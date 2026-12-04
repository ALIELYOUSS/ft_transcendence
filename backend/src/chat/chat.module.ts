import { Module } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { ChatController } from './chat.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { PrismaModule } from '../prisma/prisma.module.js';
<<<<<<< HEAD

@Module({
  imports: [PrismaModule],
  providers: [ChatService, ChatGateway],
  controllers: [ChatController]
=======
import { NotificationModule } from '../notifications/notification.module.js';

@Module({
  imports: [PrismaModule, NotificationModule],
  providers: [ChatService, ChatGateway],
  controllers: [ChatController],
  exports: [ChatService, ChatGateway]
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
})
export class ChatModule {}
