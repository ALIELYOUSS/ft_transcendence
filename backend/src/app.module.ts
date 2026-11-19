import { Module } from '@nestjs/common';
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
  ],
})
export class AppModule {}
