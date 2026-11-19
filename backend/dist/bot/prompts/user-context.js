"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserContextService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_js_1 = require("../../prisma/prisma.service.js");
const location_service_js_1 = require("../location/location.service.js");
let UserContextService = class UserContextService {
    prisma;
    locationService;
    constructor(prisma, locationService) {
        this.prisma = prisma;
        this.locationService = locationService;
    }
    async getUserContext(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                username: true,
                bio: true,
                latitude: true,
                longitude: true,
                interests: {
                    select: {
                        name: true,
                    },
                },
            },
        });
        if (!user) {
            throw new common_1.NotFoundException('User not found');
        }
        const interests = user.interests.map((interest) => interest.name);
        let location = 'Unknown';
        if (user.latitude !== null && user.longitude !== null) {
            location = await this.locationService.getCityFromCoordinates(user.latitude, user.longitude);
        }
        return `
      User profile:
      - Username: ${user.username}
      - Bio: ${user.bio ?? 'Not provided'}
      - Interests: ${interests.length > 0 ? interests.join(', ') : 'Not provided'}
      - Location: ${location}
          `.trim();
    }
};
exports.UserContextService = UserContextService;
exports.UserContextService = UserContextService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_js_1.PrismaService,
        location_service_js_1.LocationService])
], UserContextService);
//# sourceMappingURL=user-context.js.map