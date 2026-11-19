import type { Response } from 'express';
import { BotService } from './bot.service.js';
import { CreateChat } from './dto/create-chat.request.js';
import { ConfigService } from '@nestjs/config';
export declare class BotController {
    private readonly botService;
    private readonly config;
    constructor(botService: BotService, config: ConfigService);
    private readonly logger;
    stream(body: CreateChat, res: Response): Promise<void>;
}
