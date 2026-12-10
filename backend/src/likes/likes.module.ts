
import { Module } from '@nestjs/common';
import { LikesController } from './likes.controller';

import { LikesService } from './likes.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';
import { BlocksModule } from '../blocks/blocks.module';

@Module({
  imports: [PrismaModule,NotificationModule,BlocksModule],
  controllers: [LikesController],
  providers: [LikesService],
  exports: [LikesService],
})
export class LikesModule {}
