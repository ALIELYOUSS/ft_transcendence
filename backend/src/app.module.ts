import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { SlotsModule } from './slots/slots.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [AuthModule, PrismaModule, SlotsModule, SettingsModule,],
})
export class AppModule {}
