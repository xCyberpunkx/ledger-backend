import { Controller, Post, Req, Res, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { Webhook } from 'svix';
import { PrismaService } from '../prisma/prisma.service';

// Clerk sends webhooks for user.created / user.updated / user.deleted etc.
// This is the primary path that keeps our User table in sync; the guard's
// upsert-on-first-request is only the fallback for when this hasn't fired yet.
//
// IMPORTANT: this route needs the RAW request body (not JSON-parsed) to
// verify the svix signature. In main.ts, exclude this path from the
// global JSON body parser, or configure it with `express.raw()` — see
// the note in SETUP.md once you wire this in.
@Controller('webhooks/clerk')
export class ClerkWebhookController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async handle(@Req() req: Request, @Res() res: Response) {
    const secret = process.env.CLERK_WEBHOOK_SECRET;
    const svixId = req.headers['svix-id'] as string;
    const svixTimestamp = req.headers['svix-timestamp'] as string;
    const svixSignature = req.headers['svix-signature'] as string;

    if (!secret || !svixId || !svixTimestamp || !svixSignature) {
      return res.status(HttpStatus.BAD_REQUEST).send('Missing svix headers');
    }

    const wh = new Webhook(secret);
    let event: any;
    try {
      // req.body must be the raw Buffer/string here, not pre-parsed JSON —
      // svix verifies the signature against the exact bytes Clerk sent.
      event = wh.verify(req.body, {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      });
    } catch {
      return res.status(HttpStatus.BAD_REQUEST).send('Invalid signature');
    }

    switch (event.type) {
      case 'user.created':
      case 'user.updated': {
        const data = event.data;
        await this.prisma.user.upsert({
          where: { clerkUserId: data.id },
          update: {
            email: data.email_addresses?.[0]?.email_address ?? '',
            name:
              `${data.first_name ?? ''} ${data.last_name ?? ''}`.trim() ||
              'Unnamed',
          },
          create: {
            clerkUserId: data.id,
            email: data.email_addresses?.[0]?.email_address ?? '',
            name:
              `${data.first_name ?? ''} ${data.last_name ?? ''}`.trim() ||
              'Unnamed',
          },
        });
        break;
      }
      case 'user.deleted': {
        // Membership/etc. cascade via onDelete: Cascade in schema.prisma —
        // deleting the User row is enough, Prisma/Postgres handle the rest.
        await this.prisma.user
          .delete({ where: { clerkUserId: event.data.id } })
          .catch(() => undefined); // already gone — not an error worth surfacing
        break;
      }
    }

    return res.status(HttpStatus.OK).send({ received: true });
  }
}
