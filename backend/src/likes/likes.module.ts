
import { Module } from '@nestjs/common';
import { LikesController } from './likes.controller';
import { CommentLikesController } from './comment-likes.controller';
import { LikesService } from './likes.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [LikesController,CommentLikesController,],
  providers: [LikesService],
})
export class LikesModule {}
