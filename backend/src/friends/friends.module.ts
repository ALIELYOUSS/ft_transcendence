import { Module } from '@nestjs/common';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [PrismaModule, AuthModule,NotificationModule,],
  controllers: [FriendsController],
  providers: [FriendsService]
})
export class FriendsModule {}
