import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import googleConfig from './auth/google/google-oauth.config';
import { BotModule } from './bot/bot.module.js';
import { ChatModule } from './chat/chat.module';
import { CommentsModule } from './comments/comments.module';
import { FriendsModule } from './friends/friends.module';
import { ImageAnalysisModule } from './image-analysis/image-analysis.module.js';
import { LikesModule } from './likes/likes.module';
import { NotificationModule } from './notifications/notification.module';
import { PostsModule } from './posts/posts.module';
import { PrismaModule } from './prisma/prisma.module';
import { SettingsModule } from './settings/settings.module';
import { SlotsModule } from './slots/slots.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';
import { BlogsModule } from './blogs/blogs.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [googleConfig] }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    PrismaModule,
    AuthModule,
    SlotsModule,
    SettingsModule,
    BotModule,
    ChatModule,
    NotificationModule,
    CommentsModule,
    LikesModule,
    PostsModule,
    UploadsModule,
    UsersModule,
    FriendsModule,
    ImageAnalysisModule,
    BlogsModule,
  ],
})
export class AppModule {}
