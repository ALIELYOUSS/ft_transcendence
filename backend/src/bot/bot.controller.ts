import { Body, Controller, Post, Res, HttpException, UseGuards, UsePipes, ValidationPipe, Logger, HttpCode, } from '@nestjs/common';
import type { Response } from 'express';
import { BotService } from './bot.service.js';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CreateChat } from './dto/create-chat.request.js';
import { JwtGuard } from '../auth/guards/guards.js';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator.js';

@Controller('bot')
@UseGuards(ThrottlerGuard, JwtGuard)
export class BotController {
  constructor(private readonly botService: BotService) {}

  @HttpCode(200)
  @Post('stream')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async stream(
    @Body() body: CreateChat,
    @CurrentUserId() userId: string,
    @Res() res: Response,
  ) {
    const abort = new AbortController();

    res.on('close', () => {
      if (!res.writableEnded) {
        abort.abort();
      }
    });

    // SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    try {
      const conversation = this.botService.getOrCreateConversation(
        userId,
        body.conversationId,
      );

      // Send the conversation ID to the frontend.
      res.write(
        `event: conversation\ndata: ${JSON.stringify(conversation.conversationId)}\n\n`,
      );

      // Stream the assistant response using trusted backend history.
      for await (const text of this.botService.chatStream(
        conversation.messages,
        userId,
        conversation.conversationId,
        body.message,
        abort.signal,
      )) {
        if (abort.signal.aborted) {
          break;
        }

        res.write(`data: ${JSON.stringify(text)}\n\n`);
      }

      if (!abort.signal.aborted) {
        res.write('data: [DONE]\n\n');
      }
    } catch (err) {
      if (abort.signal.aborted) {
        return;
      }

      const errorMessage =
        err instanceof HttpException
          ? err.message
          : 'Something went wrong, please try again.';

      res.write(
        `event: error\ndata: ${JSON.stringify(errorMessage)}\n\n`,
      );
    } finally {
      res.end();
    }
  }
}