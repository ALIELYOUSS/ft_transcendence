import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { GoogleEmailInUseException } from './google-email-in-use.exception';
import { GoogleEmailUnverifiedException } from './google-email-unverified.exception';
import { frontendUrl } from '../frontend-url';

@Catch()
export class GoogleAuthFailureFilter implements ExceptionFilter {
  private readonly logger = new Logger(GoogleAuthFailureFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const code =
      exception instanceof GoogleEmailUnverifiedException
        ? 'google_email_unverified'
        : exception instanceof GoogleEmailInUseException
          ? 'google_email_in_use'
          : 'google_failed';

    if (code === 'google_failed') {
      const reason = exception instanceof Error ? exception.message : String(exception);
      this.logger.warn(`Google sign-in failed: ${reason}`);
    }

    if (!response.headersSent) {
      response.redirect(`${frontendUrl()}/auth/login?error=${code}`);
    }
  }
}
