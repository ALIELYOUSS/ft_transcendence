
import { Injectable, ServiceUnavailableException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { ChatMessageDto } from './dto/create-chat.request.js';
import { systemPrompt } from './prompts/system-prompt.js';
import { UserContextService } from './prompts/user-context.js';
import { RankingService } from './ranking/ranking.service.js';
import { RankedSocialContext } from './ranking/ranking.types.js';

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

@Injectable()
export class BotService {
  private readonly ai: GoogleGenAI;
  private readonly logger = new Logger(BotService.name);

  private readonly firstTextTimeoutMs = 6000;
  private readonly streamTimeoutMs = 5000;

  constructor(
    private readonly config: ConfigService,
    private readonly userContextService: UserContextService,
    private readonly rankingService: RankingService,
  ) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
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

  async *chatStream(
    messages: ChatMessageDto[],
    userId: string,
    clientSignal?: AbortSignal,
  ): AsyncGenerator<string> {
    const baseContents = messages.map((message) => ({
      role: message.role,
      parts: [{ text: message.content }],
    }));

    const wantsSlotDiscovery = isSlotDiscoveryRequest(messages);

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

    for (const model of this.getModels())
    {
      if (clientSignal?.aborted)
        return;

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
            sent += chunk.text;
            yield chunk.text;
          }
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
          return;
        }
      } finally {
        clearTimeout(timer);
      }
    }
    if (sent) {
      yield '\n\n(Sorry, I lost connection for a moment. Please send your message again.)';
      return;
    }

    throw new ServiceUnavailableException(
      'The assistant is busy right now. Please try again in a few seconds.',
    );
  }
}



//private readonly ai: GoogleGenAI; //SDK client used to communicate with gemini API
//SDK stands for Software Development Kit.
//An SDK is a collection of tools provided by a company to make using its service easier.