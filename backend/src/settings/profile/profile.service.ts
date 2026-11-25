import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdateAccountDto } from '../dto/update-account.dto'

@Injectable()
export class ProfileService {
    constructor (private readonly prisma: PrismaService) {}

    async getMyProfile(userId: string)
    {
        return this.prisma.user.
    }
}