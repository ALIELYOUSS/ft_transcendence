import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

@Injectable()
export class ImageAnalysisService {
  private readonly ai?: GoogleGenAI;
  private readonly logger = new Logger(ImageAnalysisService.name);

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      this.logger.warn(
        'GEMINI_API_KEY missing: AI features are disabled',
      );
      return;
    }

    this.ai = new GoogleGenAI({ apiKey });
  }

  private getModels(): string[] {
    const main = this.config.get<string>('GEMINI_MODEL');
    const fallback = this.config.get<string>('GEMINI_FALLBACK_MODELS');

    if (!main?.trim()) {
      throw new Error('GEMINI_MODEL is not configured.');
    }

    const fallbackModels = fallback
      ? fallback
          .split(',')
          .map((model) => model.trim())
          .filter(Boolean)
      : [];

    // Primary model first, followed by unique fallback models.
    return [...new Set([main.trim(), ...fallbackModels])];
  }

  private async analyzeImage(
    file: UploadedImageFile,
    prompt: string,
  ): Promise<string> {
    const ai = this.ai;

    if (!ai) {
      throw new ServiceUnavailableException(
        'AI is not configured.',
      );
    }

    try {
      const models = this.getModels();

      let lastError: unknown;

      for (const model of models) {
        try {
          this.logger.log(`Trying Gemini model: ${model}`);

          const response = await ai.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType: file.mimetype,
                      data: file.buffer.toString('base64'),
                    },
                  },
                ],
              },
            ],
          });

          const result = response.text;

          if (!result?.trim()) {
            throw new Error(
              `Gemini model ${model} returned an empty response.`,
            );
          }

          this.logger.log(`Gemini model succeeded: ${model}`);

          return result.trim();
        } catch (error) {
          lastError = error;

          this.logger.warn(
            `Gemini model ${model} failed. Trying the next model if available.`,
          );
        }
      }

      this.logger.error(
        'All configured Gemini models failed',
        lastError instanceof Error
          ? lastError.stack
          : String(lastError),
      );

      throw new ServiceUnavailableException(
        'Image analysis is temporarily unavailable.',
      );
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      this.logger.error(
        'Gemini image analysis configuration or execution failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw new ServiceUnavailableException(
        'Image analysis is temporarily unavailable.',
      );
    }
  }

  private extractJson(response: string): string {
    const cleaned = response
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');

    if (start === -1 || end === -1 || end < start) {
      throw new Error('No valid JSON object found in Gemini response.');
    }

    return cleaned.slice(start, end + 1);
  }

  async generateTags(file: UploadedImageFile): Promise<string[]> {
    const prompt = `
      Analyze this image and generate 5 to 10 relevant tags.

      Tags should describe the visible subjects, activities, objects,
      environment, or themes.

      Rules:
      - Use short and meaningful tags.
      - Avoid duplicate tags.
      - Do not invent details that are not visible.
      - Return ONLY valid JSON in this format:
        {"tags": ["tag1", "tag2", "tag3"]}
    `;

    const result = await this.analyzeImage(file, prompt);

    try {
      this.logger.log(`Gemini tags response: ${result}`);

      const json = this.extractJson(result);
      const parsed: unknown = JSON.parse(json);

      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !('tags' in parsed) ||
        !Array.isArray(parsed.tags) ||
        !parsed.tags.every(
          (tag: unknown) => typeof tag === 'string',
        )
      ) {
        throw new Error('Invalid tags response.');
      }

      const tags = [
        ...new Set(
          parsed.tags
            .map((tag: string) => tag.trim().toLowerCase())
            .filter(Boolean),
        ),
      ];

      if (tags.length === 0) {
        throw new Error('Gemini returned no valid tags.');
      }

      return tags;
    } catch (error) {
      this.logger.error(
        'Could not process Gemini tags response',
        error instanceof Error ? error.stack : String(error),
      );

      throw new ServiceUnavailableException(
        'Could not process the generated image tags.',
      );
    }
  }

  async describeImage(file: UploadedImageFile): Promise<string> {
    const prompt = `
      Describe this image clearly and naturally.

      Mention the main visible subjects, activities, objects,
      and environment.

      Do not guess identities or invent details.
      Keep the description concise and informative.
    `;

    return this.analyzeImage(file, prompt);
  }
}
