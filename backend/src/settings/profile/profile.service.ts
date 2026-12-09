import { BadRequestException, Injectable } from '@nestjs/common'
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
  avatarUrl: true,
  interests: { select: { name: true } },
  _count: {
      select: {
      posts: true,
      hostedSlots: true,
      friends: { where: { status: 'ACCEPTED' } },
      friendOf: { where: { status: 'ACCEPTED' } },
    },
  }
} as const

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: profileSelect,
    })
  }

  async updateMe(userId: string, data: UpdateProfileDto) {
    const { interests, website, ...fields } = data

    const cleanInterests = interests?.map((name) => name.trim())

    if ( cleanInterests !== undefined && ( cleanInterests.some((name) => name.length === 0 || name.length > 50) ||
        new Set(cleanInterests).size !== cleanInterests.length)) {
      throw new BadRequestException('Interests must be unique, non-empty, and at most 50 characters')}

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...fields,
        ...(website !== undefined && {
          website: website.trim() || null,
        }),
        ...(cleanInterests !== undefined && {
          interests: {
            set: [],
            connectOrCreate: cleanInterests.map((name) => ({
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