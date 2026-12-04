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
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import {
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  setAuthCookies,
  setTwoFactorLoginCookie,
} from './cookies/auth-cookies';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CurrentUserId } from './decorators/current-user-id.decorator';
import { CreateAuthDto } from './dto/create-auth.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateAuthDto } from './dto/update-auth.dto';
import { GoogleUser } from './google/google.strategy';
import { AdminGuard, JwtGuard, OwnerOrAdminGuard } from './guards/guards';
import { createTwoFactorLoginToken } from './jwt/tokens';
import { AuthService } from './auth.service';

// Note on `@Res({ passthrough: true })`: it gives us the response object so we can
// set cookies, while still letting Nest send whatever we `return` as the JSON body.

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ---------------------------------------------------------------------------
  // Email + password
  // ---------------------------------------------------------------------------

  @Post('register')
  register(@Body() body: CreateAuthDto) {
    return this.authService.register(body);
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.login(body.email, body.password);

    // Password correct but 2FA is on: the browser must now send the 6-digit code
    // to POST /auth/2fa/login. This cookie remembers who is signing in (5 minutes).
    if (result.twoFactorRequired) {
      setTwoFactorLoginCookie(response, createTwoFactorLoginToken(result.userId));
      return { twoFactorRequired: true };
    }

    setAuthCookies(response, { accessToken: result.accessToken, refreshToken: result.refreshToken });
    return { user: result.user };
  }

  // ---------------------------------------------------------------------------
  // Google login
  // Step 1: the browser opens /auth/google and gets sent to Google.
  // Step 2: Google sends the browser back to /auth/google/callback.
  // ---------------------------------------------------------------------------

  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleLogin() {
    // Empty on purpose: the Google guard redirects to Google before this runs.
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() request: Request, @Res() response: Response) {
    const googleUser = request.user as GoogleUser;
    const result = await this.authService.loginWithGoogle(googleUser);

    // 2FA on: the login page asks for the code (?step=2fa), then calls POST /auth/2fa/login.
    if (result.twoFactorRequired) {
      setTwoFactorLoginCookie(response, createTwoFactorLoginToken(result.userId));
      response.redirect(`${process.env.FRONTEND_URL}/auth/login?step=2fa`);
      return;
    }

    // Tokens go in httpOnly cookies, never in the URL.
    setAuthCookies(response, { accessToken: result.accessToken, refreshToken: result.refreshToken });
    response.redirect(`${process.env.FRONTEND_URL}/auth/google/callback`);
  }

  // ---------------------------------------------------------------------------
  // Session
  // ---------------------------------------------------------------------------

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken = request.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokens = await this.authService.refresh(refreshToken);
    setAuthCookies(response, tokens);
    return { message: 'Tokens refreshed' };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken = request.cookies?.[REFRESH_TOKEN_COOKIE];
    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    clearAuthCookies(response);
    return { message: 'Logged out successfully' };
  }

  // Who is logged in? The frontend calls this to know the current user.
  // Must stay ABOVE @Get(':id'), otherwise Nest reads "me" as an id.
  @Get('me')
  @UseGuards(JwtGuard)
  async getMe(@CurrentUserId() userId: string) {
    const user = await this.authService.getMe(userId);
    return { user };
  }

  // ---------------------------------------------------------------------------
  // User accounts (protected routes)
  // ---------------------------------------------------------------------------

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
  @UseGuards(JwtGuard, OwnerOrAdminGuard)
  @HttpCode(204)
  changePassword(@Param('id', ParseUUIDPipe) id: string, @Body() body: ChangePasswordDto) {
    return this.authService.changePassword(id, body);
  }

  @Delete(':id')
  @UseGuards(JwtGuard, OwnerOrAdminGuard)
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.authService.remove(id);
  }
}
