import { BadRequestException, Injectable, ConflictException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { UpdateProfileDto } from '../dto/update-profile.dto'
import { Prisma } from '@prisma/client'

const profileSelect = {
  id: true,
  username: true,
  firstname: true,
  email: true,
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
      throw new BadRequestException('Interests must be unique, non-empty')}
    

    if (fields.username){
      const taken = await this.prisma.user.findFirst({
        where: {
          username: {
            equals: fields.username,
            mode : 'insensitive'
          },
          id: {not: userId},
        },
        select: {id:true}
      })
      if (taken)
          throw new ConflictException('Username is already taken')
    }
    try{
      return await this.prisma.user.update({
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
    }catch(error){
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ConflictException('Username is already taken')
      }

      throw error
    }
  }
}