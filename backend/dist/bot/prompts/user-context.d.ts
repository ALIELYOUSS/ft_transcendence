import { PrismaService } from '../../prisma/prisma.service.js';
import { LocationService } from '../location/location.service.js';
export declare class UserContextService {
    private readonly prisma;
    private readonly locationService;
    constructor(prisma: PrismaService, locationService: LocationService);
    getUserContext(userId: string): Promise<string>;
}
