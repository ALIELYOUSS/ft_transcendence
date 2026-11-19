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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatController = void 0;
const common_1 = require("@nestjs/common");
const send_messgae_dto_js_1 = require("./dto/send-messgae.dto.js");
const config_1 = require("@nestjs/config");
const chat_service_js_1 = require("./chat.service.js");
let ChatController = class ChatController {
    chatService;
    config;
    constructor(chatService, config) {
        this.chatService = chatService;
        this.config = config;
    }
    getMessage(chatId, req) {
        const userId = this.config.get('TEST_USER_ID');
        if (!userId)
            throw new Error('TEST_USER_ID is not configured.');
        return this.chatService.getMessages(chatId, userId);
    }
    sendMessage(chatId, message, req) {
        const userId = this.config.get('TEST_USER_ID');
        if (!userId)
            throw new Error('TEST_USER_ID is not configured.');
        return this.chatService.sendMessage(message, userId, chatId);
    }
    getChatDetails(chatId, req) {
        const userId = this.config.get('TEST_USER_ID');
        if (!userId)
            throw new Error('TEST_USER_ID is not configured.');
        return this.chatService.getChatDetails(chatId, userId);
    }
};
exports.ChatController = ChatController;
__decorate([
    (0, common_1.Get)(':chatId/messages'),
    __param(0, (0, common_1.Param)('chatId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "getMessage", null);
__decorate([
    (0, common_1.Post)(':chatId/messages'),
    __param(0, (0, common_1.Param)('chatId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, send_messgae_dto_js_1.SendMessageDto, Object]),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "sendMessage", null);
__decorate([
    (0, common_1.Get)(':chatId'),
    __param(0, (0, common_1.Param)('chatId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "getChatDetails", null);
exports.ChatController = ChatController = __decorate([
    (0, common_1.Controller)('chat'),
    __metadata("design:paramtypes", [chat_service_js_1.ChatService,
        config_1.ConfigService])
], ChatController);
//# sourceMappingURL=chat.controller.js.map