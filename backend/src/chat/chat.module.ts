import { Module } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { ChatController } from './chat.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { NotificationModule } from '../notifications/notification.module.js';

@Module({
  imports: [PrismaModule, NotificationModule],
  providers: [ChatService, ChatGateway],
  controllers: [ChatController],
  exports: [ChatService, ChatGateway]
})
export class ChatModule {}
