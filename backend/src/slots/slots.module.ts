import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';
import { SlotsService } from './slots.service';
import { SlotsController } from './slots.controller';
import { BlocksModule } from '../blocks/blocks.module';
import { XoController } from './xo/xo.controller';
import { XoService } from './xo/xo.service';

@Module({
  imports: [PrismaModule, ChatModule, NotificationModule, BlocksModule],
  controllers: [XoController, SlotsController],
  providers: [SlotsService, XoService],
})
export class SlotsModule {}
