
import { Module } from '@nestjs/common';
import { LikesController } from './likes.controller';
import { CommentLikesController } from './comment-likes.controller';
import { LikesService } from './likes.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [PrismaModule,NotificationModule,],
  controllers: [LikesController,CommentLikesController,],
  providers: [LikesService],
})
export class LikesModule {}
