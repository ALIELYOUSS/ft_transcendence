import { ExecutionContext, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import type { LoggedInRequest } from '../guards/guards';

export const CurrentUserId = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const userId = context.switchToHttp().getRequest<LoggedInRequest>().user?.sub;
  if (!userId) {
    throw new UnauthorizedException('You must be logged in');
  }
  return userId;
});
