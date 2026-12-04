<<<<<<< HEAD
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

=======
import { Controller, Get, Param, Post, Body, Delete, UseGuards } from '@nestjs/common';
import { SendMessageDto } from './dto/send-messgae.dto.js';
import { ChatService } from './chat.service.js';
import { JwtGuard } from '../auth/guards/guards.js';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator.js';

@Controller('chat')
@UseGuards(JwtGuard)
export class ChatController {
    constructor(private readonly chatService: ChatService) {}

    @Get(':chatId/messages')
    getMessage(
        @Param('chatId') chatId: string,
        @CurrentUserId() userId: string,
    ) {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
        return this.chatService.getMessages(chatId, userId);
    }

    @Post(':chatId/messages')
<<<<<<< HEAD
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
=======
    sendMessage(
        @Param('chatId') chatId: string,
        @Body() message: SendMessageDto,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.sendMessage(message, userId, chatId);
    }

    @Get(':chatId')
    getChatDetails(
        @Param('chatId') chatId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.getChatDetails(chatId, userId);
    }

    @Get()
    getUserChats(@CurrentUserId() userId: string) {
        return this.chatService.getUserChats(userId);
    }

    @Delete(':chatId')
    deleteChat(
        @Param('chatId') chatId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.deleteChat(chatId, userId);
    }
}
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
