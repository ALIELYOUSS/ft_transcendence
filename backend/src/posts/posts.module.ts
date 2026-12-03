import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { PrismaModule } from '../prisma/prisma.module';
import { UploadsModule } from '../uploads/uploads.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [PrismaModule, UploadsModule,NotificationModule,],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}