import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleStrategy } from './google/google.strategy';
import { AdminGuard, JwtGuard, OwnerOrAdminGuard } from './guards/guards';
import { TwoFactorController } from './two-factor/two-factor.controller';
import { TwoFactorService } from './two-factor/two-factor.service';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController, TwoFactorController],
  providers: [AuthService, TwoFactorService, GoogleStrategy, JwtGuard, AdminGuard, OwnerOrAdminGuard],
  exports: [JwtGuard],
})
export class AuthModule {}
