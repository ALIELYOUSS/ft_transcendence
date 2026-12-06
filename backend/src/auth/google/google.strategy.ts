import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, type StrategyOptions } from 'passport-google-oauth20';
import { CookieStateStore } from './oauth-state.store';

export type GoogleUser = {
  googleId: string;
  email?: string;
  emailVerified: boolean;
  username?: string;
};

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('google.clientId'),
      clientSecret: config.getOrThrow<string>('google.clientSecret'),
      callbackURL: config.getOrThrow<string>('google.callbackURL'),
      scope: ['email', 'profile'],
      store: new CookieStateStore(),
    } as StrategyOptions);
  }

  validate(_accessToken: string, _refreshToken: string, profile: Profile): GoogleUser {
    const email = profile.emails?.[0];
    const verified = (email as { verified?: boolean | string } | undefined)?.verified;
    return {
      googleId: profile.id,
      email: email?.value,
      emailVerified: verified === true || verified === 'true',
      username: profile.displayName,
    };
  }
}
