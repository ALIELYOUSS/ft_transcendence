import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// Global: every module (and JwtGuard, which checks the user still exists) gets the same
// PrismaService without importing PrismaModule again.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
