import { Controller, Get, Param, Post, Body, UseGuards, Req } from '@nestjs/common';
import { SendMessageDto } from './dto/send-messgae.dto.js';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service.js';
//import { JwtGuard } from '../auth/Guards/guards.js';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

@Controller('chat')
//@UseGuards(JwtGuard)
export class ChatController
{
    constructor(
        private readonly chatService: ChatService,
        private readonly config: ConfigService,
    ) {}

    @Get(':chatId/messages')
    getMessage(@Param('chatId') chatId: string, @Req() req: AuthenticatedRequest,){
        const userId = this.config.get<string>('TEST_USER_ID');
        if (!userId)
            throw new Error('TEST_USER_ID is not configured.');
        //const userId = req.user.sub;

        return this.chatService.getMessages(chatId, userId);
    }

    @Post(':chatId/messages')
    sendMessage(@Param('chatId') chatId: string, @Body() message: SendMessageDto, @Req() req: AuthenticatedRequest){
        const userId = this.config.get<string>('TEST_USER_ID');
        if (!userId)
            throw new Error('TEST_USER_ID is not configured.');

        //const userId = req.user.sub;
        return this.chatService.sendMessage(message, userId, chatId);
    }
    @Get(':chatId')
    getChatDetails(
      @Param('chatId') chatId: string,
      @Req() req: AuthenticatedRequest,
    ) {
      const userId = this.config.get<string>('TEST_USER_ID');

      if (!userId)
        throw new Error('TEST_USER_ID is not configured.');

      return this.chatService.getChatDetails(chatId, userId);
    }
}