<<<<<<< HEAD
import { Body, Controller, Post, Res, HttpException, UseGuards,  UsePipes, ValidationPipe, Logger, HttpCode, } from '@nestjs/common';
=======

import { Body, Controller, Post, Res, HttpException, UseGuards, UsePipes, ValidationPipe, Logger, HttpCode } from '@nestjs/common';
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
import type { Response } from 'express';
import { BotService } from './bot.service.js';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CreateChat } from './dto/create-chat.request.js';
<<<<<<< HEAD
import { ConfigService } from '@nestjs/config';

@Controller('bot')
@UseGuards(ThrottlerGuard)
export class BotController {
  constructor(
    private readonly botService: BotService,
    private readonly config: ConfigService,
  ) {}
=======
import { JwtGuard } from '../auth/guards/guards.js';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator.js';

@Controller('bot')
@UseGuards(ThrottlerGuard, JwtGuard)
export class BotController {
  constructor(private readonly botService: BotService) {}
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

  private readonly logger = new Logger(BotController.name);

  @HttpCode(200)
  @Post('stream')
<<<<<<< HEAD
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  )
  async stream(
    @Body() body: CreateChat,
=======
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async stream(
    @Body() body: CreateChat,
    @CurrentUserId() userId: string,
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
    @Res() res: Response,
  ) {
    const abort = new AbortController();

    res.on('close', () => {
      if (!res.writableEnded) {
<<<<<<< HEAD
        this.logger.log(
          'Client disconnected, cancelling Gemini request',
        );
=======
        this.logger.log('Client disconnected, cancelling Gemini request');
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
        abort.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    try {
<<<<<<< HEAD
      const userId = this.config.get<string>('TEST_USER_ID');
      if (!userId) {
        throw new Error('TEST_USER_ID is not configured.');
      }
      for await ( const text of this.botService.chatStream(
          body.messages,
          userId,
          abort.signal,
        )
      ) 
      {
        if (abort.signal.aborted)
          break;
        res.write(`data: ${JSON.stringify(text)}\n\n`);
      }
      if (!abort.signal.aborted)
      {
        res.write('data: [DONE]\n\n');
      }
    } catch (err)
    {
      if (abort.signal.aborted)
        return;
      const errorMessage =
        err instanceof HttpException
          ? err.message
          : 'Something went wrong, please try again.';

      res.write(
        `event: error\ndata: ${JSON.stringify(errorMessage)}\n\n`,
      );
=======
      for await (const text of this.botService.chatStream(body.messages, userId, abort.signal)) {
        if (abort.signal.aborted) break;
        res.write(`data: ${JSON.stringify(text)}\n\n`);
      }

      if (!abort.signal.aborted) {
        res.write('data: [DONE]\n\n');
      }
    } catch (err) {
      if (abort.signal.aborted) return;

      const errorMessage = err instanceof HttpException
        ? err.message
        : 'Something went wrong, please try again.';

      res.write(`event: error\ndata: ${JSON.stringify(errorMessage)}\n\n`);
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
    } finally {
      res.end();
    }
  }
<<<<<<< HEAD
}
=======
}

>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
