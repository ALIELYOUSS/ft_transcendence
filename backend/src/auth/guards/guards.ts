import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { ACCESS_TOKEN_COOKIE } from '../cookies/auth-cookies';
import { readUserIdFromAccessToken } from '../jwt/tokens';

// A guard runs before a route. If it returns true the request goes through,
// if it throws an error the request is stopped.

// After JwtGuard runs, `request.user.sub` holds the id of the logged-in user.
export type LoggedInRequest = Request & { user?: { sub: string } };

// The browser sends the token in a cookie.
// Tools like Swagger or curl can send it as "Authorization: Bearer <token>" instead.
function findAccessToken(request: Request): string | undefined {
  const cookieToken = request.cookies?.[ACCESS_TOKEN_COOKIE];
  if (cookieToken) {
    return cookieToken;
  }

  const header = request.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length);
  }

  return undefined;
}

async function isAdmin(prisma: PrismaService, userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  return user?.role === 'ADMIN';
}

// Lets the request through only if it carries a valid access token.
@Injectable()
export class JwtGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<LoggedInRequest>();

    const token = findAccessToken(request);
    if (!token) {
      throw new UnauthorizedException('Access token is required');
    }

    const userId = readUserIdFromAccessToken(token);
    if (!userId) {
      throw new UnauthorizedException('Invalid access token');
    }

    request.user = { sub: userId };
    return true;
  }
}

// Lets the request through only for admins. Use it after JwtGuard.
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<LoggedInRequest>();
    const userId = request.user?.sub;

    if (!userId) {
      throw new UnauthorizedException('You must be logged in');
    }

    if (!(await isAdmin(this.prisma, userId))) {
      throw new ForbiddenException('Administrator access is required');
    }

    return true;
  }
}

// For routes like /auth/:id — lets you through if :id is your own id, or if you are an admin.
// Use it after JwtGuard.
@Injectable()
export class OwnerOrAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<LoggedInRequest>();
    const userId = request.user?.sub;

    if (!userId) {
      throw new UnauthorizedException('You must be logged in');
    }

    const isOwner = userId === request.params.id;
    if (isOwner) {
      return true;
    }

    if (!(await isAdmin(this.prisma, userId))) {
      throw new ForbiddenException('You can only access your own account');
    }

    return true;
  }
}
