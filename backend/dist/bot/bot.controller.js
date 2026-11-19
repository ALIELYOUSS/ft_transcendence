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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var BotController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotController = void 0;
const common_1 = require("@nestjs/common");
const bot_service_js_1 = require("./bot.service.js");
const throttler_1 = require("@nestjs/throttler");
const create_chat_request_js_1 = require("./dto/create-chat.request.js");
const config_1 = require("@nestjs/config");
let BotController = BotController_1 = class BotController {
    botService;
    config;
    constructor(botService, config) {
        this.botService = botService;
        this.config = config;
    }
    logger = new common_1.Logger(BotController_1.name);
    async stream(body, res) {
        const abort = new AbortController();
        res.on('close', () => {
            if (!res.writableEnded) {
                this.logger.log('Client disconnected, cancelling Gemini request');
                abort.abort();
            }
        });
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders();
        try {
            const userId = this.config.get('TEST_USER_ID');
            if (!userId) {
                throw new Error('TEST_USER_ID is not configured.');
            }
            for await (const text of this.botService.chatStream(body.messages, userId, abort.signal)) {
                if (abort.signal.aborted)
                    break;
                res.write(`data: ${JSON.stringify(text)}\n\n`);
            }
            if (!abort.signal.aborted) {
                res.write('data: [DONE]\n\n');
            }
        }
        catch (err) {
            if (abort.signal.aborted)
                return;
            const errorMessage = err instanceof common_1.HttpException
                ? err.message
                : 'Something went wrong, please try again.';
            res.write(`event: error\ndata: ${JSON.stringify(errorMessage)}\n\n`);
        }
        finally {
            res.end();
        }
    }
};
exports.BotController = BotController;
__decorate([
    (0, common_1.HttpCode)(200),
    (0, common_1.Post)('stream'),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({
        whitelist: true,
        transform: true,
    })),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_chat_request_js_1.CreateChat, Object]),
    __metadata("design:returntype", Promise)
], BotController.prototype, "stream", null);
exports.BotController = BotController = BotController_1 = __decorate([
    (0, common_1.Controller)('bot'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    __metadata("design:paramtypes", [bot_service_js_1.BotService,
        config_1.ConfigService])
], BotController);
//# sourceMappingURL=bot.controller.js.map