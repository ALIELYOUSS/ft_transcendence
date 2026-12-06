import { Controller, Post, UploadedFile, UseInterceptors, BadRequestException, UseGuards, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImageAnalysisService } from './image-analysis.service.js';
import type { UploadedImageFile } from './image-analysis.service.js';
import { JwtGuard } from '../auth/guards/guards.js';
import { ThrottlerGuard } from '@nestjs/throttler/dist/throttler.guard.js';

@Controller('image-analysis')
@UseGuards(ThrottlerGuard, JwtGuard)
export class ImageAnalysisController {
  constructor(
    private readonly imageAnalysisService: ImageAnalysisService,
  ) {}

  private validateImage(file?: UploadedImageFile): void {
    if (!file) {
      throw new BadRequestException('An image is required.');
    }

    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Only image files are allowed.');
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('Image size must not exceed 5 MB.');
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
    this.validateImage(file);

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
    this.validateImage(file);

    const description =
      await this.imageAnalysisService.describeImage(file);

    return { description };
  }
}
