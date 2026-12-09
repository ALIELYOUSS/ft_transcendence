import { Injectable, ConflictException, NotFoundException,} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdateAccountDto } from '../dto/update-account.dto'
import { Prisma } from '@prisma/client'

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
            }
        })
        if (!user) {
            throw new NotFoundException('Account not found')
        }
        return user;
    }

    async updateAccount(userId: string, data: UpdateAccountDto) {
        const email = data.email?.trim().toLowerCase();
        let phone = data.phone;

        if (typeof phone === 'string') {
            phone = phone.trim() || null;
        }
    try {
        return await this.prisma.user.update({
            where: { id: userId },
            data: {
                email,
                phone,
            },
            select: {
                email: true,
                phone: true,
            },
        });
    }
    catch(error){
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new ConflictException('email is already taken')
      }

      throw error
    }
}
}