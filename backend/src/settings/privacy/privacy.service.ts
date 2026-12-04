import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdatePrivacyDto } from './../dto/update-privacy.dto'

@Injectable()
export class PrivacyService{
    constructor(private readonly prisma: PrismaService) {}

    async getPrivacy(userId: string) {
        return this.prisma.userSettings.upsert({ where: {userId}, create: {userId}, update:{},})
    }

    async updatePrivacy(userId: string, data: UpdatePrivacyDto)
    {
        return this.prisma.userSettings.upsert({
            where: {userId}, create: { userId,         
            profileVisibility: data.profileVisibility,
            showOnlineStatus: data.showOnlineStatus,
            slotNotifications: data.slotNotifications,
            messageNotifications: data.messageNotifications,},
            update: data,
        })
    }
}
