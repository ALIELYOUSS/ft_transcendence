import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';

import { AccountService } from './account/account.service';
import { PrivacyService } from './privacy/privacy.service';
import { ProfileService } from './profile/profile.service';

import { AccountController } from './account/account.controller';
import { PrivacyController } from './privacy/privacy.controller';
import { ProfileController } from './profile/profile.controller';


@Module ({
    imports: [PrismaModule],
    controllers: [AccountController, ProfileController, PrivacyController],
    providers: [ProfileService, PrivacyService, AccountService]
})
export class SettingsModule {}