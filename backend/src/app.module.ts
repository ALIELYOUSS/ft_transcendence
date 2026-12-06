import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { BotModule } from './bot/bot.module.js';
import { PrismaModule } from './prisma/prisma.module';
import { SlotsModule } from './slots/slots.module';
import { SettingsModule } from './settings/settings.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from '@nestjs/config';
import { ChatModule } from './chat/chat.module';
import { NotificationModule } from './notifications/notification.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { CommentsModule } from './comments/comments.module';
import { LikesModule } from './likes/likes.module';
import { PostsModule } from './posts/posts.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';
import { FriendsModule } from './friends/friends.module';
import { ImageAnalysisModule } from './image-analysis/image-analysis.module.js';


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }]), //maximum 10 requests in a 60-second time window. (for the bot rat limiting)
    AuthModule,
    PrismaModule,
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
  ],
})
export class AppModule {}
