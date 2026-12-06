import {Controller,Get,UseGuards,Req,Param,ParseUUIDPipe,UnauthorizedException, Query,ValidationPipe,} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtGuard } from '../auth/guards/guards';
import { UsersService } from './users.service';
import { SearchUsersDto } from './dto/search-users.dto';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

    @Controller('users')
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get('discover')
    @ApiOperation({ summary: 'Discover people with shared interests (search, filter, sort, pagination)' })
    discover(
        @Req() request: AuthenticatedRequest,
        @Query(new ValidationPipe({ transform: true, whitelist: true }))
        query: SearchUsersDto,
    ) {
        const userId = request.user?.sub;

        if (!userId) {
        throw new UnauthorizedException('Authenticated user is required');
        }

        return this.usersService.discover(userId, query);
    }
    @Get(':id')
    @ApiOperation({ summary: 'Get a public user profile' })
    getPublicProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    ) {
    const currentUserId = request.user?.sub;

    if (!currentUserId) {
        throw new UnauthorizedException('Authenticated user is required');
    }

    return this.usersService.getPublicProfile(id, currentUserId);
    }
}