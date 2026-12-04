import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SlotsService } from './slots.service';
import { SlotsController } from './slots.controller';

@Module({
  imports: [PrismaModule, ChatModule],
  controllers: [SlotsController],
  providers: [SlotsService],
})
export class SlotsModule {}
