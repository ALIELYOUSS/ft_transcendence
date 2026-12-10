import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  setAuthCookies,
  setTwoFactorLoginCookie,
} from './cookies/auth-cookies';
import { CurrentUserId } from './decorators/current-user-id.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateAuthDto } from './dto/update-auth.dto';
import { normalizeEmail } from './email';
import { GoogleAuthFailureFilter } from './google/google-auth-failure.filter';
import { GoogleUser } from './google/google.strategy';
import { AdminGuard, JwtGuard, OwnerOrAdminGuard } from './guards/guards';
import { createTwoFactorLoginToken } from './jwt/tokens';
import { frontendUrl } from './frontend-url';

function ipAndEmail(request: Record<string, unknown>): string {
  const body = request.body as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
  return `${String(request.ip)}|${email}`;
}

const LOGIN_LIMIT = { default: { limit: 10, ttl: 60_000, getTracker: ipAndEmail } };
const STRICT_LIMIT = { default: { limit: 20, ttl: 60_000 } };
const SESSION_LIMIT = { default: { limit: 60, ttl: 60_000 } };

function readRefreshCookie(request: Request): string | undefined {
  const token: unknown = request.cookies?.[REFRESH_TOKEN_COOKIE];
  return typeof token === 'string' && token ? token : undefined;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(ThrottlerGuard)
  @Throttle(STRICT_LIMIT)
  register(@Body() body: CreateAuthDto) {
    return this.authService.register(body);
  }

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @Throttle(LOGIN_LIMIT)
  @HttpCode(200)
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.login(body.email, body.password);

    if (result.twoFactorRequired) {
      setTwoFactorLoginCookie(response, createTwoFactorLoginToken(result.userId));
      return { twoFactorRequired: true };
    }

    setAuthCookies(response, result);
    return { user: result.user };
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleLogin() {}

  @Get('google/callback')
  @UseFilters(GoogleAuthFailureFilter)
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() request: Request, @Res() response: Response) {
    const result = await this.authService.loginWithGoogle(request.user as GoogleUser);

    if (result.twoFactorRequired) {
      setTwoFactorLoginCookie(response, createTwoFactorLoginToken(result.userId));
      response.redirect(`${frontendUrl()}/auth/login?step=2fa`);
      return;
    }

    setAuthCookies(response, result);
    response.redirect(`${frontendUrl()}/auth/google/callback`);
  }

  @Post('refresh')
  @UseGuards(ThrottlerGuard)
  @Throttle(SESSION_LIMIT)
  @HttpCode(200)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken = readRefreshCookie(request);
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    setAuthCookies(response, await this.authService.refresh(refreshToken));
    return { message: 'Tokens refreshed' };
  }

  @Post('logout')
  @UseGuards(ThrottlerGuard)
  @Throttle(SESSION_LIMIT)
  @HttpCode(200)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken = readRefreshCookie(request);
    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    clearAuthCookies(response);
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @UseGuards(JwtGuard)
  async getMe(@CurrentUserId() userId: string) {
    return { user: await this.authService.getMe(userId) };
  }

  @Get('list')
  @UseGuards(JwtGuard, AdminGuard)
  findAll() {
    return this.authService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtGuard, OwnerOrAdminGuard)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.authService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtGuard, OwnerOrAdminGuard)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateAuthDto) {
    return this.authService.update(id, body);
  }

  @Patch(':id/password')
  @UseGuards(ThrottlerGuard, JwtGuard, OwnerOrAdminGuard)
  @Throttle(STRICT_LIMIT)
  @HttpCode(204)
  async changePassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ChangePasswordDto,
    @CurrentUserId() currentUserId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.changePassword(id, body);
    if (currentUserId === id) {
      setAuthCookies(response, await this.authService.startSession(id));
    }
  }

  @Delete(':id')
  @UseGuards(JwtGuard, OwnerOrAdminGuard)
  @HttpCode(204)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() currentUserId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.remove(id);
    if (currentUserId === id) {
      clearAuthCookies(response);
    }
  }
}
