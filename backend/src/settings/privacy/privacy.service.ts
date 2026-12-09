import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdatePrivacyDto } from './../dto/update-privacy.dto'
import { EventEmitter2 } from '@nestjs/event-emitter'

@Injectable()
export class PrivacyService{
    constructor(private readonly prisma: PrismaService,
                private readonly eventEmitter: EventEmitter2) {}

    async getPrivacy(userId: string) {
        return this.prisma.userSettings.upsert({
            where: {userId}, create: {userId}, update: {},
            select: {profileVisibility: true, showOnlineStatus: true},
        })
    }

    async updatePrivacy(userId: string, data: UpdatePrivacyDto) {
      const settings = await this.prisma.userSettings.upsert({
        where: { userId },
        create: {
          userId,
          profileVisibility: data.profileVisibility,
          showOnlineStatus: data.showOnlineStatus,
        },
        update: data,
        select: {
          profileVisibility: true,
          showOnlineStatus: true,
        },
      });
    
      if (data.showOnlineStatus !== undefined) {
        this.eventEmitter.emit('privacy.online-status.updated', {
          userId,
          showOnlineStatus: settings.showOnlineStatus,
        });
      }
    
      return settings;
    }
}
