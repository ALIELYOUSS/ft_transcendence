import { Module } from '@nestjs/common';
import { BotController } from './bot.controller.js';
import { BotService } from './bot.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
<<<<<<< HEAD
import { LocationModule } from './location/location.module.js';
import { UserContextService } from './prompts/user-context.js';

@Module({
  imports: [PrismaModule, LocationModule],
  controllers: [BotController],
  providers: [BotService, UserContextService],
=======
import { UserContextService } from './prompts/user-context.js';

@Module({
  imports: [PrismaModule],
  controllers: [BotController],
  providers: [BotService, UserContextService,]
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
})
export class BotModule {}

