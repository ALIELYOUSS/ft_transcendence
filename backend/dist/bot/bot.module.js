"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotModule = void 0;
const common_1 = require("@nestjs/common");
const bot_controller_js_1 = require("./bot.controller.js");
const bot_service_js_1 = require("./bot.service.js");
const prisma_module_js_1 = require("../prisma/prisma.module.js");
const location_module_js_1 = require("./location/location.module.js");
const user_context_js_1 = require("./prompts/user-context.js");
let BotModule = class BotModule {
};
exports.BotModule = BotModule;
exports.BotModule = BotModule = __decorate([
    (0, common_1.Module)({
        imports: [prisma_module_js_1.PrismaModule, location_module_js_1.LocationModule],
        controllers: [bot_controller_js_1.BotController],
        providers: [bot_service_js_1.BotService, user_context_js_1.UserContextService],
    })
], BotModule);
//# sourceMappingURL=bot.module.js.map