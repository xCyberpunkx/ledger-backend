import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { verifyToken, createClerkClient } from '@clerk/backend';
import { UsersService } from '../users/users.service';

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

// This is the NestJS equivalent of what Clerk's Next.js middleware does
// on the frontend: read the Authorization header, verify the JWT's
// signature against Clerk's public key, and reject anything that fails.
// A Guard runs before the route handler — if canActivate() returns false
// or throws, the controller method never executes.
@Injectable()
export class ClerkAuthGuard implements CanActivate {
  constructor(private readonly usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const token = authHeader.slice('Bearer '.length);

    let clerkUserId: string;
    try {
      const payload = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
      clerkUserId = payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Self-healing lookup: the webhook (see webhooks/clerk-webhook.controller.ts)
    // is the normal path for creating this row, but if it hasn't landed yet
    // (local dev without a public webhook URL, retry delay, etc.) we fetch
    // the identity straight from Clerk and upsert rather than 401ing a
    // perfectly valid, signed-in user.
    let user = await this.usersService.findByClerkId(clerkUserId);
    if (!user) {
      const clerkUser = await clerkClient.users.getUser(clerkUserId);
      user = await this.usersService.upsertFromClerk({
        clerkUserId,
        email: clerkUser.emailAddresses[0]?.emailAddress ?? '',
        name:
          `${clerkUser.firstName ?? ''} ${clerkUser.lastName ?? ''}`.trim() ||
          'Unnamed',
      });
    }

    // Attach to the request so a @CurrentUser() param decorator (and any
    // downstream guard, like the org-role guard coming in ORG-03) can
    // read it without hitting the DB again.
    request.user = user;
    return true;
  }
}
