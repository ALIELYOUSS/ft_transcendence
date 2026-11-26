import { Injectable, ConflictException, NotFoundException,} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdateAccountDto } from '../dto/update-account.dto'

@Injectable()
export class AccountService{
    constructor (private readonly prisma: PrismaService) {}

    async getAccount(userId: string)
    {
        const user = await this.prisma.user.findUnique({
            where: {id: userId},
            select:{
            id: true,
            email:true,
            phone: true,
            language: true,
            }
        })
        if (!user) {
            throw new NotFoundException('Account not found')
        }
        return user;
    }

    async updateAccount(userId: string, data: UpdateAccountDto) {
    if (data.email) {
     const normalizedEmail = data.email.trim().toLowerCase()
     const emailOwner = await this.prisma.user.findUnique({
       where: { email: normalizedEmail },
       select: { id: true },
     })

    if (emailOwner && emailOwner.id !== userId) {
        throw new ConflictException('Email is already in use')
    }
        data.email = normalizedEmail
    }

    if (data.phone === '') {
        data.phone = null
    }

    return this.prisma.user.update({
        where: { id: userId },
        data: {
          email: data.email,
          phone: data.phone,
          language: data.language,
        },
      })
    }
}