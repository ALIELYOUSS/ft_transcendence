import { Body, Controller, Get, Patch, UseGuards,} from '@nestjs/common'
import { CurrentUserId } from '../../auth/decorators/current-user-id.decorator'
import { JwtGuard } from '../../auth/guards/guards'
import { UpdateProfileDto } from './../dto/update-profile.dto'
import { ProfileService } from './profile.service'

@Controller('/settings/profile')
@UseGuards(JwtGuard)
export class ProfileController{
    constructor (private readonly profileService: ProfileService) {}

    @Get('me')
    getMyProfile(@CurrentUserId() userId: string)
    {
        return this.profileService.getMyProfile(userId)
    }

    @Patch('me')
    updateMe(@CurrentUserId() userId: string, @Body() body: UpdateProfileDto)
    {
        return this.profileService.updateMe(userId, body)
    }
}
