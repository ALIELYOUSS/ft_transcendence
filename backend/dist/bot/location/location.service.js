"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var LocationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocationService = void 0;
const common_1 = require("@nestjs/common");
let LocationService = LocationService_1 = class LocationService {
    logger = new common_1.Logger(LocationService_1.name);
    async getCityFromCoordinates(latitude, longitude) {
        if (!Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180) {
            return 'Unknown';
        }
        const url = new URL('https://nominatim.openstreetmap.org/reverse');
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('lat', String(latitude));
        url.searchParams.set('lon', String(longitude));
        url.searchParams.set('zoom', '10');
        url.searchParams.set('addressdetails', '1');
        try {
            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'WeMeet-chatbot',
                    'Accept-Language': 'en',
                },
                signal: AbortSignal.timeout(5000),
            });
            if (!response.ok) {
                this.logger.warn(`Nominatim returned HTTP ${response.status}`);
                return 'Unknown';
            }
            const data = (await response.json());
            const address = data.address;
            return (address?.city ||
                address?.town ||
                address?.village ||
                address?.municipality ||
                address?.county ||
                address?.state ||
                address?.country ||
                'Unknown');
        }
        catch (error) {
            this.logger.warn(`Location lookup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
            return 'Unknown';
        }
    }
};
exports.LocationService = LocationService;
exports.LocationService = LocationService = LocationService_1 = __decorate([
    (0, common_1.Injectable)()
], LocationService);
//# sourceMappingURL=location.service.js.map