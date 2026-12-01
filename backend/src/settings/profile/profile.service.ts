import { BadRequestException, ConflictException, Injectable, NotFoundException, } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdateProfileDto } from '../dto/update-profile.dto'

const profileSelect = {
  id: true,
  username: true,
  firstname: true,
  lastname: true,
  location: true,
  website: true,
  bio: true,
  // avatarUrl: true,
  interests: { select: { name: true } },
}

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: profileSelect,
    })

    if (!user) {
      throw new NotFoundException('profile not found')
    }
    return user
  }

  async updateMe(userId: string, data: UpdateProfileDto) {
    if (data.username) {
      const exuser = await this.prisma.user.findUnique({
        where: { username: data.username },
        select: { id: true },
      })

      if (exuser && exuser.id !== userId) {
        throw new ConflictException('username already taken')
      }
    }

    if (data.interests !== undefined && data.interests.length === 0) {
      throw new BadRequestException('you must select at least one interest')
    }

    const { interests, ...fields } = data

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...fields,
        ...(interests !== undefined && {
          interests: {
            set: [], // remove the old links
            connectOrCreate: interests.map((name) => ({
              where: { name },
              create: { name },
            })),
          },
        }),
      },
      select: profileSelect,
    })
  }
}