import { ConflictException, ForbiddenException, Injectable, Logger, ServiceUnavailableException,} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { ChatMessageDto } from './dto/create-chat.request.js';
import { systemPrompt } from './prompts/system-prompt.js';
import { UserContextService } from './prompts/user-context.js';
import { RankingService } from './ranking/ranking.service.js';
import { RankedSocialContext } from './ranking/ranking.types.js';
import { randomUUID } from 'crypto';

const SLOTS_MARKER = '<<<SLOTS>>>';

function isSlotDiscoveryRequest(messages: ChatMessageDto[]): boolean {
  const lastUserMessage = [...messages]
    .reverse()
    .find((message) => message.role === 'user')
    ?.content.toLowerCase() ?? '';

  const patterns = [
    /\b(find|show|recommend|suggest|search for|look for|discover|list)\b.{0,60}\b(meetups?|slots?|hangouts?)\b/i,
    /\b(meetups?|slots?|hangouts?)\b.{0,60}\b(available|open|nearby|recommend|suggest|find|show|join)\b/i,
    /\b(any|what|which)\b.{0,30}\b(meetups?|slots?|hangouts?)\b/i,
    /\b(what can i join|something to join|anything happening)\b/i,
    /\b(join|book)\b.{0,40}\b(meetup|slot|hangout)\b/i,
  ];

  return patterns.some((pattern) => pattern.test(lastUserMessage));
}

type StoredConversation = {
  userId: string;
  messages: ChatMessageDto[];
  updatedAt: number;
};

@Injectable()
export class BotService {
  private readonly ai: GoogleGenAI;
  private readonly logger = new Logger(BotService.name);

  private readonly conversations = new Map<string, StoredConversation>();
  private readonly activeConversations = new Set<string>();

  private readonly maxHistoryMessages = 20;
  private readonly conversationTtlMs = 30 * 60 * 1000;

  private readonly firstTextTimeoutMs = 6000;
  private readonly streamTimeoutMs = 5000;

  constructor(
    private readonly config: ConfigService,
    private readonly userContextService: UserContextService,
    private readonly rankingService: RankingService,
  ) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
        this.logger.warn('GEMINI_API_KEY missing: AI features are disabled');
        return;
      }

    this.ai = new GoogleGenAI({ apiKey });
  }

  private getModels(): string[] {
    const main = this.config.get<string>('GEMINI_MODEL');
    const fallback = this.config.get<string>('GEMINI_FALLBACK_MODELS');

    if (!main) {
      throw new Error('GEMINI_MODEL is not configured.');
    }

    const fallbackModels = fallback
      ? fallback.split(',').map((m) => m.trim()).filter(Boolean)
      : [];

    return [...new Set([main, ...fallbackModels])];
  }

  private cleanupExpiredConversations() {
    const now = Date.now();

    for (const [id, conversation] of this.conversations) {
      if (now - conversation.updatedAt > this.conversationTtlMs) {
        this.conversations.delete(id);
      }
    }
  }

  getOrCreateConversation(userId: string, conversationId?: string) {
    this.cleanupExpiredConversations();

    if (conversationId) {
      const existing = this.conversations.get(conversationId);

      if (existing) {
        if (existing.userId !== userId) {
          throw new ForbiddenException('You cannot access this conversation');
        }

        existing.updatedAt = Date.now();

        return {
          conversationId,
          messages: [...existing.messages],
        };
      }
    }

    const newConversationId = randomUUID();

    this.conversations.set(newConversationId, {
      userId,
      messages: [],
      updatedAt: Date.now(),
    });

    return {
      conversationId: newConversationId,
      messages: [],
    };
  }

  private saveConversation(
    conversationId: string,
    userId: string,
    messages: ChatMessageDto[],
    userMessage: string,
    assistantMessage: string,
  ) {
    const conversation = this.conversations.get(conversationId);

    if (!conversation || conversation.userId !== userId) {
      throw new ForbiddenException('Conversation not found');
    }
    const updatedMessages: ChatMessageDto[] = [
      ...messages,
      { role: 'user', content: userMessage },
      { role: 'model', content: assistantMessage },
    ];
    
    conversation.messages = updatedMessages.slice(-this.maxHistoryMessages);
   conversation.updatedAt = Date.now();
  }


  async *chatStream(
    messages: ChatMessageDto[],
    userId: string,
    conversationId: string,
    userMessage: string,
    clientSignal?: AbortSignal,
  ): AsyncGenerator<string>
  {
    if (this.activeConversations.has(conversationId)) {
      throw new ConflictException(
        'A response is already in progress for this conversation.',
      );
    }

    this.activeConversations.add(conversationId);

    try {
      yield* this.streamChatTurn(
        messages,
        userId,
        conversationId,
        userMessage,
        clientSignal,
      );
    } finally {
      this.activeConversations.delete(conversationId);
    }
  }

  private async *streamChatTurn(
    messages: ChatMessageDto[],
    userId: string,
    conversationId: string,
    userMessage: string,
    clientSignal?: AbortSignal,
  ): AsyncGenerator<string> {
    if (!this.ai) {
      throw new ServiceUnavailableException('AI is not configured');
    }
    const conversationMessages: ChatMessageDto[] = [
      ...messages,
      {
        role: 'user',
        content: userMessage,
      },
    ];

    const baseContents = conversationMessages.map((message) => ({
      role: message.role,
      parts: [{ text: message.content }],
    }));

    const wantsSlotDiscovery = isSlotDiscoveryRequest(conversationMessages);


    const userContext =
      await this.userContextService.getUserContext(userId);

    let social: RankedSocialContext | null = null;

    let socialBlock = wantsSlotDiscovery
      ? 'Social data is unavailable right now. Do not invent slots.'
      : 'The user has not requested slot discovery. Do not mention or recommend specific available slots.';

    if (wantsSlotDiscovery) {
      try {
        const socialData =
          await this.userContextService.getSocialContext(userId);
      
        social = await this.rankingService.rankSlotsWithAI(
          socialData,
          clientSignal,
        );
      
        socialBlock = this.rankingService.formatSocial(social);
      } catch (error) {
        console.error('[BOT SOCIAL CONTEXT ERROR]', error);
      }
    }

    const personalizedSystemPrompt = `
      ${systemPrompt}

      Current WeMeet user profile:
      ${userContext}

      ${socialBlock}
    `;

    let sent = '';

    const saveAssistantTurn = (assistantMessage: string) => {
      this.saveConversation(
        conversationId,
        userId,
        messages,
        userMessage,
        assistantMessage,
      );
    };

    for (const model of this.getModels())
    {
      if (clientSignal?.aborted) {
        if (sent) {
          saveAssistantTurn(sent);
        }
        return;
      }

      const contents = sent
        ? [
            ...baseContents,
            {
              role: 'model',
              parts: [{ text: sent }],
            },
            {
              role: 'user',
              parts: [
                {
                  text: 'Your previous reply was cut off. Continue exactly where it stopped. Do not repeat anything and do not greet again.',
                },
              ],
            },
          ]
        : baseContents;

      const controller = new AbortController();

      const abortSignal = clientSignal
        ? AbortSignal.any([
            controller.signal,
            clientSignal,
          ])
        : controller.signal;

      let timer = setTimeout(
        () => controller.abort(),
        this.firstTextTimeoutMs,
      );
      let modelSent = '';

      try {
        const stream =
          await this.ai.models.generateContentStream({
            model,
            contents,
            config: {
              abortSignal,
              systemInstruction: personalizedSystemPrompt,
            },
          });
        for await (const chunk of stream) {
          clearTimeout(timer);

          timer = setTimeout(
            () => controller.abort(),
            this.streamTimeoutMs,
          );

          if (chunk.text) {
            modelSent += chunk.text;
            sent += chunk.text;
            yield chunk.text;
          }
        }

        if (!modelSent.trim()) {
          throw new Error(`Gemini model ${model} returned no text.`);
        }

        if (sent) {
          saveAssistantTurn(sent);
        }

        if (wantsSlotDiscovery) {
          const cards = this.rankingService.extractSlotCards(
            sent,
            social,
          );
        
          if (cards.length > 0) {
            yield `\n\n${SLOTS_MARKER}${JSON.stringify(cards)}`;
          }
        }

        return;
      } catch {
        if (clientSignal?.aborted) {
          if (sent) {
            saveAssistantTurn(sent);
          }
          return;
        }
      } finally {
        clearTimeout(timer);
      }
    }
    if (sent) {
      const apology =
        '\n\n(Sorry, I lost connection for a moment. Please send your message again.)';
      saveAssistantTurn(`${sent}${apology}`);
      yield apology;
      return;
    }

    throw new ServiceUnavailableException(
      'The assistant is busy right now. Please try again in a few seconds.',
    );
  }
}


