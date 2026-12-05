import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdatePrivacyDto } from './../dto/update-privacy.dto'

@Injectable()
export class PrivacyService{
    constructor(private readonly prisma: PrismaService) {}

    async getPrivacy(userId: string) {
        return this.prisma.userSettings.upsert({
            where: {userId}, create: {userId}, update: {},
            select: {profileVisibility: true, showOnlineStatus: true},
        })
    }

    async updatePrivacy(userId: string, data: UpdatePrivacyDto)
    {
        return this.prisma.userSettings.upsert({
            where: {userId}, create: {userId, profileVisibility: data.profileVisibility,
            showOnlineStatus: data.showOnlineStatus,},
            update: data,
            select: { profileVisibility: true, showOnlineStatus: true},
        })
    }
}
