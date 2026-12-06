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
  private readonly ai: GoogleGenAI;
  private readonly logger = new Logger(ImageAnalysisService.name);

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }

    this.ai = new GoogleGenAI({ apiKey });
  }

  private getModel(): string {
    const model = this.config.get<string>('GEMINI_MODEL');

    if (!model) {
      throw new Error('GEMINI_MODEL is not configured.');
    }

    return model;
  }

  private async analyzeImage(
    file: UploadedImageFile,
    prompt: string,
  ): Promise<string> {
    try {
      const response = await this.ai.models.generateContent({
        model: this.getModel(),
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

      if (!result) {
        throw new Error('Gemini returned an empty response.');
      }

      return result.trim();
    } catch (error) {
      this.logger.error(
        'Gemini image analysis failed',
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
        !parsed.tags.every((tag: unknown) => typeof tag === 'string')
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

