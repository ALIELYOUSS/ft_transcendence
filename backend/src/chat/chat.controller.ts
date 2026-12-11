import { Controller, Get, Param, Post, Body, Delete, UseGuards, ParseUUIDPipe, UsePipes, ValidationPipe, Query } from '@nestjs/common';
import { SendMessageDto } from './dto/send-messgae.dto.js';
import { ChatService } from './chat.service.js';
import { JwtGuard } from '../auth/guards/guards.js';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator.js';

@Controller('chat')
@UseGuards(JwtGuard)
@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
export class ChatController {
    constructor(private readonly chatService: ChatService) {}

    @Get(':chatId/messages')
    getMessage(
        @Param('chatId', ParseUUIDPipe) chatId: string,
        @CurrentUserId() userId: string,
        @Query('cursor') cursor?: string,
    ) {
        return this.chatService.getMessages(chatId, userId, cursor);
    }

    @Post(':chatId/messages')
    sendMessage(
        @Param('chatId', ParseUUIDPipe) chatId: string,
        @Body() message: SendMessageDto,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.sendMessage(message, userId, chatId);
    }

    @Get(':chatId')
    getChatDetails(
        @Param('chatId', ParseUUIDPipe) chatId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.getChatDetails(chatId, userId);
    }

    @Get()
    getUserChats(@CurrentUserId() userId: string) {
        return this.chatService.getUserChats(userId);
    }

    @Post('direct/:userId')
    openDirectChat(
        @Param('userId', ParseUUIDPipe) otherUserId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.openDirectChat(userId, otherUserId);
    }

    @Delete(':chatId')
    deleteChat(
        @Param('chatId', ParseUUIDPipe) chatId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.chatService.deleteChat(chatId, userId);
    }
}
