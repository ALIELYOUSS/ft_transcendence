import { BadRequestException, Controller, Post, UploadedFile, UseGuards, UseInterceptors, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImageAnalysisService } from './image-analysis.service.js';
import type { UploadedImageFile } from './image-analysis.service.js';
import { JwtGuard } from '../auth/guards/guards.js';
import { ThrottlerGuard } from '@nestjs/throttler/dist/throttler.guard.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

@Controller('image-analysis')
@UseGuards(ThrottlerGuard, JwtGuard)
export class ImageAnalysisController {
  constructor(
    private readonly imageAnalysisService: ImageAnalysisService,
  ) {}

  private async validateImage(file?: UploadedImageFile): Promise<void> {
    if (!file) {
      throw new BadRequestException('An image is required.');
    }

    if (!file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('The uploaded image is empty.');
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('Image size must not exceed 5 MB.');
    }

    const { fileTypeFromBuffer } = await import('file-type');
    const detected = await fileTypeFromBuffer(file.buffer);

    if (
      !detected ||
      !ALLOWED_IMAGE_MIME_TYPES.has(detected.mime) ||
      file.mimetype !== detected.mime
    ) {
      throw new BadRequestException(
        'Only valid JPEG, PNG, WebP, or GIF images are allowed.',
      );
    }
  }

  @Post('tags')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  async generateTags(
    @UploadedFile() file: UploadedImageFile,
  ) {
    await this.validateImage(file);

    const tags = await this.imageAnalysisService.generateTags(file);

    return { tags };
  }

  @Post('description')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  async describeImage(
    @UploadedFile() file: UploadedImageFile,
  ) {
    await this.validateImage(file);

    const description =
      await this.imageAnalysisService.describeImage(file);

    return { description };
  }
}

