import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { ACCESS_TOKEN_COOKIE } from '../cookies/auth-cookies';
import { readUserIdFromAccessToken } from '../jwt/tokens';

export type LoggedInRequest = Request & { user?: { sub: string } };

function findAccessToken(request: Request): string | undefined {
  const cookieToken: unknown = request.cookies?.[ACCESS_TOKEN_COOKIE];
  if (typeof cookieToken === 'string' && cookieToken) {
    return cookieToken;
  }

  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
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

function getLoggedInUserId(context: ExecutionContext): string {
  const userId = context.switchToHttp().getRequest<LoggedInRequest>().user?.sub;
  if (!userId) {
    throw new UnauthorizedException('You must be logged in');
  }
  return userId;
}

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<LoggedInRequest>();

    const token = findAccessToken(request);
    if (!token) {
      throw new UnauthorizedException('Access token is required');
    }

    const userId = readUserIdFromAccessToken(token);
    if (!userId) {
      throw new UnauthorizedException('Invalid access token');
    }

    // An access token stays valid for 15 minutes. If the account was deleted in the meantime,
    // refuse it here with 401 instead of letting every route fail later with a 500.
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }

    request.user = { sub: userId };
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const userId = getLoggedInUserId(context);
    if (!(await isAdmin(this.prisma, userId))) {
      throw new ForbiddenException('Administrator access is required');
    }
    return true;
  }
}

@Injectable()
export class OwnerOrAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const userId = getLoggedInUserId(context);
    const request = context.switchToHttp().getRequest<LoggedInRequest>();

    if (userId === request.params.id) {
      return true;
    }
    if (!(await isAdmin(this.prisma, userId))) {
      throw new ForbiddenException('You can only access your own account');
    }
    return true;
  }
}
