import { ExecutionContext, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import type { LoggedInRequest } from '../guards/guards';

// Gives a route the id of the logged-in user.
//
// Usage (any module):
//   @Get('my-posts')
//   @UseGuards(JwtGuard)
//   getMyPosts(@CurrentUserId() userId: string) { ... }
//
// It only works on routes protected by JwtGuard: the guard checks the token
// and saves the user id on the request, this decorator just reads it back.
export const CurrentUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<LoggedInRequest>();
    const userId = request.user?.sub;

    // Only happens if someone forgets @UseGuards(JwtGuard) on the route.
    if (!userId) {
      throw new UnauthorizedException('You must be logged in');
    }

    return userId;
  }
);
