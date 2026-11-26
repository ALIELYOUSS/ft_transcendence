import { Body, Controller, Get, Patch, UseGuards,} from '@nestjs/common'
import { CurrentUserId } from '../../auth/decorators/current-user-id.decorator'
import { UpdateAccountDto } from '../dto/update-account.dto'
import { JwtGuard } from '../../auth/guards/guards'
import { AccountService } from './account.service'

@Controller('settings/account')
@UseGuards(JwtGuard)
export class AccountController{
    constructor(private readonly accountService: AccountService) {}

    @Get('me')
    getAccount(@CurrentUserId() userId: string) {
        return this.accountService.getAccount(userId)
    }
    @Patch('me')
    updateAccount(@CurrentUserId() userId: string, @Body() body: UpdateAccountDto)
    {
        return this.accountService.updateAccount(userId, body);
    }
}