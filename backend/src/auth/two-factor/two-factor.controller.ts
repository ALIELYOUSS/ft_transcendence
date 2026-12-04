import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../auth.service';
import {
  TWO_FACTOR_LOGIN_COOKIE,
  clearTwoFactorLoginCookie,
  setAuthCookies,
} from '../cookies/auth-cookies';
import { CurrentUserId } from '../decorators/current-user-id.decorator';
import { TwoFactorCodeDto } from '../dto/two-factor-code.dto';
import { JwtGuard } from '../guards/guards';
import { readUserIdFromTwoFactorLoginToken } from '../jwt/tokens';
import { TwoFactorService } from './two-factor.service';

// Routes (through nginx, add /api in front):
//   POST /auth/2fa/setup    logged in   -> { secret, otpauthUrl, qrCode }
//   POST /auth/2fa/enable   logged in   { code } -> { recoveryCodes }
//   POST /auth/2fa/disable  logged in   { code }  (app code or recovery code)
//   POST /auth/2fa/login    after the password step  { code } -> { user } + login cookies
// Whether 2FA is on: `twoFactorEnabled` in GET /auth/me.
@Controller('auth/2fa')
export class TwoFactorController {
  constructor(
    private readonly twoFactorService: TwoFactorService,
    private readonly authService: AuthService
  ) {}

  @Post('setup')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  setup(@CurrentUserId() userId: string) {
    return this.twoFactorService.setup(userId);
  }

  @Post('enable')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  enable(@CurrentUserId() userId: string, @Body() body: TwoFactorCodeDto) {
    return this.twoFactorService.enable(userId, body.code);
  }

  @Post('disable')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  async disable(@CurrentUserId() userId: string, @Body() body: TwoFactorCodeDto) {
    await this.twoFactorService.disable(userId, body.code);
    return { message: 'Two-factor authentication disabled' };
  }

  // Second step of the login. The first step (password, or Google) left a 5-minute
  // twoFactorLoginToken cookie saying who is signing in; here we check the code
  // and only then give the real login cookies.
  @Post('login')
  @HttpCode(200)
  async login(
    @Req() request: Request,
    @Body() body: TwoFactorCodeDto,
    @Res({ passthrough: true }) response: Response
  ) {
    const pendingToken = request.cookies?.[TWO_FACTOR_LOGIN_COOKIE];
    const userId = pendingToken ? readUserIdFromTwoFactorLoginToken(pendingToken) : null;
    if (!userId) {
      throw new UnauthorizedException('Your sign-in has expired. Please sign in again.');
    }

    await this.twoFactorService.verifyLoginCode(userId, body.code);

    const { user, accessToken, refreshToken } = await this.authService.startSession(userId);
    clearTwoFactorLoginCookie(response);
    setAuthCookies(response, { accessToken, refreshToken });
    return { user };
  }
}
