
import { Module } from '@nestjs/common';
import { ImageAnalysisController } from './image-analysis.controller.js';
import { ImageAnalysisService } from './image-analysis.service.js';

@Module({
  controllers: [ImageAnalysisController],
  providers: [ImageAnalysisService],
  exports: [ImageAnalysisService],
})
export class ImageAnalysisModule {}
