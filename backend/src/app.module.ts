import { Module } from '@nestjs/common';
<<<<<<< HEAD
import { BotModule } from './bot/bot.module.js';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module.js';
import { ChatModule } from './chat/chat.module.js';


@Module({
  imports: [
    BotModule, 
    ConfigModule.forRoot({ isGlobal: true }), 
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }]), PrismaModule, ChatModule,
=======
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

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }]),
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
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
  ],
})
export class AppModule {}
