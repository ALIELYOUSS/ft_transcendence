import { Body, Controller, Get, Patch, UseGuards,} from '@nestjs/common'
import { CurrentUserId } from '../../auth/decorators/current-user-id.decorator'
import { JwtGuard } from '../../auth/guards/guards'
import { UpdatePrivacyDto } from './../dto/update-privacy.dto'
import { PrivacyService } from './privacy.service'

@Controller('settings/privacy')
@UseGuards(JwtGuard)
export class PrivacyController {
  constructor(private readonly privacyService: PrivacyService) {}

  @Get('me')
  getPrivacy(@CurrentUserId() userId: string) {
    return this.privacyService.getPrivacy(userId)
  }

  @Patch('me')
  updatePrivacy(
    @CurrentUserId() userId: string,
    @Body() body: UpdatePrivacyDto,
  ) {
    return this.privacyService.updatePrivacy(userId, body)
  }
}