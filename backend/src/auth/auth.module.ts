import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import googleConfig from './google/google-oauth.config';
import { GoogleStrategy } from './google/google.strategy';
import { AdminGuard, JwtGuard, OwnerOrAdminGuard } from './guards/guards';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TwoFactorController } from './two-factor/two-factor.controller';
import { TwoFactorService } from './two-factor/two-factor.service';

@Module({
  imports: [
    PrismaModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [googleConfig],
    }),
  ],
  controllers: [AuthController, TwoFactorController],
  providers: [
    AuthService,
    TwoFactorService,
    GoogleStrategy,
    JwtGuard,
    AdminGuard,
    OwnerOrAdminGuard,
  ],
  exports: [JwtGuard],//ana lizadtha
})
export class AuthModule {}
