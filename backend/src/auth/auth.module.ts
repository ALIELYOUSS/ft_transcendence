import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import googleConfig from './google/google-oauth.config';
import { GoogleStrategy } from './google/google.strategy';
import { AdminGuard, JwtGuard, OwnerOrAdminGuard } from './guards/guards';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    PrismaModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [googleConfig],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, GoogleStrategy, JwtGuard, AdminGuard, OwnerOrAdminGuard],
  exports: [JwtGuard],//ana lizadtha
})
export class AuthModule {}
