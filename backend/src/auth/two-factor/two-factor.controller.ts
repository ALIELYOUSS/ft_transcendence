import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from '../auth.service';
import { TWO_FACTOR_LOGIN_COOKIE, clearTwoFactorLoginCookie, setAuthCookies } from '../cookies/auth-cookies';
import { CurrentUserId } from '../decorators/current-user-id.decorator';
import { TwoFactorCodeDto } from '../dto/two-factor-code.dto';
import { JwtGuard } from '../guards/guards';
import { readUserIdFromTwoFactorLoginToken } from '../jwt/tokens';
import { TwoFactorService } from './two-factor.service';

@Controller('auth/2fa')
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class TwoFactorController {
  constructor(
    private readonly twoFactorService: TwoFactorService,
    private readonly authService: AuthService,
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

  @Post('login')
  @HttpCode(200)
  async login(@Req() request: Request, @Body() body: TwoFactorCodeDto, @Res({ passthrough: true }) response: Response) {
    const pendingToken: unknown = request.cookies?.[TWO_FACTOR_LOGIN_COOKIE];
    const userId = typeof pendingToken === 'string' ? readUserIdFromTwoFactorLoginToken(pendingToken) : null;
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
