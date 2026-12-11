import { ConflictException } from '@nestjs/common';

// Thrown when Google returns an email that already belongs to a password account.
// That account's email was never verified (signup does not send a mail), so it could
// have been created by someone else on purpose: we do not link Google to it.
export class GoogleEmailInUseException extends ConflictException {
  constructor() {
    super('An account with this email already exists. Sign in with your email and password.');
  }
}
