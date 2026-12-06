import { UnauthorizedException } from '@nestjs/common';

export class GoogleEmailUnverifiedException extends UnauthorizedException {
  constructor() {
    super('Your Google email address is not verified');
  }
}
