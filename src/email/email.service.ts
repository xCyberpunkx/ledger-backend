import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

// Generic enough to be reused by V5's activity notifications later — one
// place that knows how to send an email, everything else just calls
// send(). Degrades gracefully instead of throwing if RESEND_API_KEY isn't
// set (e.g. local dev before you've configured it): logs instead of
// crashing, same reasoning as the frontend's /api/contact route.
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;

  constructor() {
    const apiKey = process.env.RESEND_API_KEY;
    this.resend = apiKey ? new Resend(apiKey) : null;
  }

  async send(input: SendEmailInput): Promise<{ delivered: boolean }> {
    if (!this.resend) {
      this.logger.warn(
        `RESEND_API_KEY not set — logging instead of sending: to=${input.to} subject="${input.subject}"`,
      );
      return { delivered: false };
    }

    const { error } = await this.resend.emails.send({
      from: process.env.EMAIL_FROM ?? 'Ledger <onboarding@resend.dev>',
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    if (error) {
      this.logger.error(
        `Resend delivery failed for ${input.to}: ${error.message}`,
      );
      return { delivered: false };
    }

    return { delivered: true };
  }
}
