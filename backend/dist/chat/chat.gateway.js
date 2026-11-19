"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ChatGateway_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const common_1 = require("@nestjs/common");
const socket_io_1 = require("socket.io");
const Jwt = __importStar(require("jsonwebtoken"));
const chat_service_js_1 = require("./chat.service.js");
const send_chat_message_dto_js_1 = require("./dto/send-chat-message.dto.js");
const join_chat_dto_js_1 = require("./dto/join-chat.dto.js");
let ChatGateway = ChatGateway_1 = class ChatGateway {
    chatService;
    socketClients = new Map();
    logger = new common_1.Logger(ChatGateway_1.name);
    server;
    constructor(chatService) {
        this.chatService = chatService;
    }
    handleConnection(client) {
        const token = client.handshake.auth?.token;
        if (!token) {
            client.disconnect();
            return;
        }
        try {
            const payload = Jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
            if (typeof payload === 'string' || !payload.sub) {
                client.disconnect();
                return;
            }
            const userId = payload.sub;
            client.data.userId = userId;
            let sockets = this.socketClients.get(userId);
            if (!sockets) {
                sockets = new Set();
                this.socketClients.set(userId, sockets);
            }
            sockets.add(client.id);
        }
        catch (error) {
            client.disconnect();
            return;
        }
        this.logger.log(`Client connected: ${client.id}`);
    }
    async handleJoinChat(client, data) {
        const userId = client.data.userId;
        if (!userId)
            throw new websockets_1.WsException('Unauthorized');
        const { chatId } = data;
        const chat = await this.chatService.findChat(chatId);
        if (!chat)
            throw new websockets_1.WsException('Chat not found');
        if (!chat.isActive)
            throw new websockets_1.WsException('This chat is closed');
        const participant = await this.chatService.findChatParticipant(chatId, userId);
        if (!participant)
            throw new websockets_1.WsException('You are not a participant in this chat');
        await client.join(chatId);
        this.logger.log(`User ${userId} joined chat ${chatId}`);
    }
    async handleSendMessage(client, data) {
        const userId = client.data.userId;
        if (!userId)
            throw new websockets_1.WsException('Unauthorized');
        const { chatId, content } = data;
        if (!client.rooms.has(chatId))
            throw new websockets_1.WsException('You must join this chat first');
        const message = await this.chatService.sendMessage({ content }, userId, chatId);
        this.server.to(chatId).emit('newMessage', message);
    }
    removeUserFromRoom(userId, chatId) {
        const sockets = this.socketClients.get(userId);
        if (!sockets)
            return;
        for (const socketId of sockets) {
            const socket = this.server.sockets.sockets.get(socketId);
            if (socket)
                socket.leave(chatId);
        }
    }
    async handleLeaveChat(client, data) {
        const userId = client.data.userId;
        if (!userId)
            throw new websockets_1.WsException('Unauthorized');
        const { chatId } = data;
        const participant = await this.chatService.findChatParticipant(chatId, userId);
        if (!participant)
            throw new websockets_1.WsException('You are not a participant in this chat');
        await client.leave(chatId);
        this.logger.log(`User ${userId} left chat ${chatId}`);
    }
    handleDisconnect(client) {
        const userId = client.data.userId;
        if (!userId)
            return;
        const sockets = this.socketClients.get(userId);
        if (!sockets)
            return;
        sockets.delete(client.id);
        if (sockets.size === 0)
            this.socketClients.delete(userId);
        this.logger.log(`Client disconnected: ${client.id}`);
    }
};
exports.ChatGateway = ChatGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", socket_io_1.Server)
], ChatGateway.prototype, "server", void 0);
__decorate([
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, transform: true, })),
    (0, websockets_1.SubscribeMessage)('joinChat'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, join_chat_dto_js_1.JoinChatDto]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleJoinChat", null);
__decorate([
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, transform: true, })),
    (0, websockets_1.SubscribeMessage)('sendMessage'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, send_chat_message_dto_js_1.SendChatMessageDto]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleSendMessage", null);
__decorate([
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ whitelist: true, transform: true, })),
    (0, websockets_1.SubscribeMessage)('leaveChat'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, join_chat_dto_js_1.JoinChatDto]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleLeaveChat", null);
exports.ChatGateway = ChatGateway = ChatGateway_1 = __decorate([
    (0, websockets_1.WebSocketGateway)(),
    __metadata("design:paramtypes", [chat_service_js_1.ChatService])
], ChatGateway);
//# sourceMappingURL=chat.gateway.js.map