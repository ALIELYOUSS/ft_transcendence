import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdateProfileDto } from '../dto/update-profile.dto'

@Injectable()
export class ProfileService{
    constructor (private readonly prisma: PrismaService) {}
    async getmyProfile(userId: string)
    {
        const user = await this.prisma.user.findUnique({
            where: {id: userId},
            select: {
                id: true,
                username: true,
                firstname: true,
                lastname: true,
                location: true,
                website: true,
                bio: true,
                // avatarUrl: true,
                interests: { select: { name: true},},
            },
        })
        if (!user){
            throw new NotFoundException('profile not found')
        }
        return user;
    }

    async updateMe(userId: string, data: UpdateProfileDto) {
        if (data.username)
        {
            const exuser = await this.prisma.user.findUnique({
                where: {username: data.username},
                select: {id: true},
            });

            if (exuser && exuser.id !== userId){
                throw new ConflictException('username already taken');
            }
        }
        if (data.interests !== undefined){
            if (data.interests.length === 0){
                throw new BadRequestException('you must select at least one interest')
            }
        }

        const interestsUpdate = data.interests
        return this.prisma.user.update({
            where: {id: userId},
            data: {
                username: data.username,
                firstname: data.firstname,
                lastname: data.lastname,
                bio: data.bio,
                location: data.location,
                website: data.website,
                interests: data.interests ? {
                    set: [],
                    connectOrCreate: data.interests.map((name) => 
                    {(
                        where: {name},
                        data: {name},
                    )})
                }
            }
        })

    }
}