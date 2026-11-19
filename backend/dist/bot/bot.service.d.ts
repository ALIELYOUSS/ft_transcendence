import { ConfigService } from '@nestjs/config';
import { ChatMessageDto } from './dto/create-chat.request.js';
import { UserContextService } from './prompts/user-context.js';
export declare class BotService {
    private readonly config;
    private readonly userContextService;
    private readonly ai;
    private readonly logger;
    private readonly firstTextTimeoutMs;
    private readonly streamTimeoutMs;
    constructor(config: ConfigService, userContextService: UserContextService);
    private getModels;
    private sleep;
    chatStream(messages: ChatMessageDto[], userId: string, clientSignal?: AbortSignal): AsyncGenerator<string>;
}
