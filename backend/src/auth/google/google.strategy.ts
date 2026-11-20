import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-google-oauth20';

// The information we keep from a Google profile.
export type GoogleUser = {
  googleId: string;
  email?: string;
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
    });
  }

  // Passport calls this after Google confirms the login.
  // Whatever we return here becomes `request.user` in the controller.
  validate(_accessToken: string, _refreshToken: string, profile: Profile): GoogleUser {
    return {
      googleId: profile.id,
      email: profile.emails?.[0]?.value,
      username: profile.displayName,
    };
  }
}
