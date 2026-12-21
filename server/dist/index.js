import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const app = express();
app.use(cors({ origin: true }));
app.use(express.json());
// ================================
// БАЗА ДАННЫХ
// ================================
const dataDir = path.join(process.cwd(), 'server', 'data');
const dataFile = path.join(dataDir, 'spirit.json');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}
const ADMIN_EMAIL = 'admin@admin.com';
const defaultChannels = [
    {
        id: 'general',
        name: 'общий',
        createdAt: new Date().toISOString()
    },
    {
        id: 'games',
        name: 'игры',
        createdAt: new Date().toISOString()
    },
    {
        id: 'memes',
        name: 'мемы',
        createdAt: new Date().toISOString()
    }
];
function loadDatabase() {
    if (!fs.existsSync(dataFile)) {
        return {
            accounts: [],
            messages: [],
            channels: defaultChannels,
            directMessages: []
        };
    }
    try {
        const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        const accounts = (data.accounts || []).map((account) => ({
            ...account,
            role: account.email?.toLowerCase() === ADMIN_EMAIL
                ? 'admin'
                : 'member'
        }));
        const channels = Array.isArray(data.channels) && data.channels.length > 0
            ? data.channels
            : defaultChannels;
        const validChannelIds = channels.map(channel => channel.id);
        const messages = (data.messages || []).map((message) => ({
            id: message.id || randomUUID(),
            user: message.user || 'Неизвестный',
            authorId: message.authorId || undefined,
            text: message.text || '',
            time: message.time || '',
            channel: message.channel && validChannelIds.includes(message.channel)
                ? message.channel
                : 'general',
            editedAt: message.editedAt || null,
            reactions: Array.isArray(message.reactions)
                ? message.reactions
                : [],
            replyTo: message.replyTo || null
        }));
        const directMessages = Array.isArray(data.directMessages)
            ? data.directMessages
                .filter((message) => accounts.some(user => user.id === message.fromId) &&
                accounts.some(user => user.id === message.toId))
                .map((message) => ({
                id: message.id || randomUUID(),
                fromId: message.fromId,
                toId: message.toId,
                fromName: message.fromName || 'Неизвестный',
                text: message.text || '',
                time: message.time || '',
                readAt: message.readAt || null,
                editedAt: message.editedAt || null,
                reactions: Array.isArray(message.reactions)
                    ? message.reactions
                    : [],
                replyTo: message.replyTo || null
            }))
            : [];
        return {
            accounts,
            messages,
            channels,
            directMessages
        };
    }
    catch {
        return {
            accounts: [],
            messages: [],
            channels: defaultChannels,
            directMessages: []
        };
    }
}
let database = loadDatabase();
function saveDatabase() {
    fs.writeFileSync(dataFile, JSON.stringify(database, null, 2));
}
saveDatabase();
const colors = [
    '#9c82ff',
    '#55c6b0',
    '#f0a36d',
    '#e879a9',
    '#70a5f5'
];
const SECRET = process.env.SPIRIT_SECRET || 'change-this-secret-before-deployment';
// ================================
// АВТОРИЗАЦИЯ
// ================================
function hashPassword(password, salt) {
    return scryptSync(password, salt, 64).toString('hex');
}
function createToken(userId) {
    const payload = Buffer.from(JSON.stringify({
        userId,
        expires: Date.now() + 30 * 24 * 60 * 60 * 1000
    })).toString('base64url');
    const signature = createHmac('sha256', SECRET)
        .update(payload)
        .digest('base64url');
    return `${payload}.${signature}`;
}
function verifyToken(token) {
    try {
        const [payload, signature] = token.split('.');
        if (!payload || !signature)
            return null;
        const expected = createHmac('sha256', SECRET)
            .update(payload)
            .digest('base64url');
        const a = Buffer.from(signature);
        const b = Buffer.from(expected);
        if (a.length !== b.length || !timingSafeEqual(a, b)) {
            return null;
        }
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
        if (typeof data.userId !== 'string' ||
            typeof data.expires !== 'number' ||
            data.expires < Date.now()) {
            return null;
        }
        return data.userId;
    }
    catch {
        return null;
    }
}
function publicAccount(account) {
    return {
        id: account.id,
        name: account.name,
        email: account.email,
        color: account.color,
        role: account.role
    };
}
function getAccountFromToken(token) {
    const userId = verifyToken(token);
    if (!userId)
        return null;
    return database.accounts.find(user => user.id === userId) || null;
}
function getRequestAccount(req) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ')
        ? header.slice(7)
        : '';
    return getAccountFromToken(token);
}
function formatTime() {
    return new Date().toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
    });
}
// ================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ 1.0
// ================================
function normalizeEmoji(value) {
    return String(value || '').trim().slice(0, 16);
}
function emitChannelMessageUpdate(message) {
    io.to(message.channel).emit('message:updated', message);
}
function emitChannelMessageDelete(channelId, messageId) {
    io.to(channelId).emit('message:deleted', { messageId });
}
function emitDmMessageUpdate(message) {
    io.to(`user:${message.fromId}`).emit('dm:updated', message);
    io.to(`user:${message.toId}`).emit('dm:updated', message);
}
function emitDmMessageDelete(message) {
    const payload = {
        messageId: message.id,
        fromId: message.fromId,
        toId: message.toId
    };
    io.to(`user:${message.fromId}`).emit('dm:deleted', payload);
    io.to(`user:${message.toId}`).emit('dm:deleted', payload);
}
// ================================
// SOCKET.IO
// ================================
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE']
    },
    maxHttpBufferSize: 1e6
});
const users = new Map();
function getOnlineAccountIds() {
    return new Set([...users.values()].map(user => user.accountId));
}
// ================================
// HTTP API
// ================================
app.get('/health', (_req, res) => {
    res.json({
        ok: true,
        app: 'Spirit',
        version: '1.0.0'
    });
});
// ================================
// РЕГИСТРАЦИЯ И ВХОД
// ================================
app.post('/api/register', (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 24);
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (name.length < 2) {
        return res.status(400).json({
            error: 'Никнейм должен содержать минимум 2 символа'
        });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            error: 'Укажи корректный email'
        });
    }
    if (password.length < 8 || password.length > 128) {
        return res.status(400).json({
            error: 'Пароль должен содержать от 8 до 128 символов'
        });
    }
    if (database.accounts.some(user => user.email === email)) {
        return res.status(409).json({
            error: 'Аккаунт с таким email уже существует'
        });
    }
    const salt = randomBytes(16).toString('hex');
    const account = {
        id: randomUUID(),
        name,
        email,
        salt,
        passwordHash: hashPassword(password, salt),
        color: colors[Math.floor(Math.random() * colors.length)],
        role: email === ADMIN_EMAIL ? 'admin' : 'member'
    };
    database.accounts.push(account);
    saveDatabase();
    res.status(201).json({
        token: createToken(account.id),
        user: publicAccount(account)
    });
});
app.post('/api/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const account = database.accounts.find(user => user.email === email);
    if (!account) {
        return res.status(401).json({
            error: 'Неверный email или пароль'
        });
    }
    const hash = Buffer.from(hashPassword(password, account.salt), 'hex');
    const savedHash = Buffer.from(account.passwordHash, 'hex');
    if (hash.length !== savedHash.length ||
        !timingSafeEqual(hash, savedHash)) {
        return res.status(401).json({
            error: 'Неверный email или пароль'
        });
    }
    res.json({
        token: createToken(account.id),
        user: publicAccount(account)
    });
});
app.get('/api/me', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    res.json({ user: publicAccount(account) });
});
// ================================
// API КАНАЛОВ
// ================================
app.get('/api/channels', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    res.json({
        channels: database.channels
    });
});
app.post('/api/channels', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    if (account.role !== 'admin') {
        return res.status(403).json({
            error: 'Создавать каналы может только администратор'
        });
    }
    const name = String(req.body?.name || '').trim();
    if (name.length < 2 || name.length > 30) {
        return res.status(400).json({
            error: 'Название канала должно содержать от 2 до 30 символов'
        });
    }
    const channel = {
        id: `channel-${randomUUID()}`,
        name,
        createdAt: new Date().toISOString()
    };
    database.channels.push(channel);
    saveDatabase();
    io.emit('channels:updated', database.channels);
    res.status(201).json({
        channel,
        channels: database.channels
    });
});
app.delete('/api/channels/:id', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    if (account.role !== 'admin') {
        return res.status(403).json({
            error: 'Удалять каналы может только администратор'
        });
    }
    const channelId = req.params.id;
    const channelIndex = database.channels.findIndex(channel => channel.id === channelId);
    if (channelIndex === -1) {
        return res.status(404).json({
            error: 'Канал не найден'
        });
    }
    if (database.channels.length <= 1) {
        return res.status(400).json({
            error: 'Нельзя удалить последний канал'
        });
    }
    database.channels.splice(channelIndex, 1);
    database.messages = database.messages.filter(message => message.channel !== channelId);
    saveDatabase();
    io.in(channelId).socketsLeave(channelId);
    io.emit('channel:deleted', { channelId });
    io.emit('channels:updated', database.channels);
    res.json({
        ok: true,
        channels: database.channels
    });
});
// ================================
// API ПОЛЬЗОВАТЕЛЕЙ
// ================================
app.get('/api/users', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const onlineIds = getOnlineAccountIds();
    const result = database.accounts
        .filter(user => user.id !== account.id)
        .map(user => ({
        id: user.id,
        name: user.name,
        color: user.color,
        role: user.role,
        online: onlineIds.has(user.id)
    }));
    res.json({ users: result });
});
// ================================
// SPIRIT 1.0 — РЕДАКТИРОВАНИЕ СООБЩЕНИЙ КАНАЛОВ
// ================================
app.patch('/api/messages/:messageId', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const message = database.messages.find(item => item.id === req.params.messageId);
    if (!message) {
        return res.status(404).json({
            error: 'Сообщение не найдено'
        });
    }
    if (message.authorId !== account.id) {
        return res.status(403).json({
            error: 'Редактировать можно только свои сообщения'
        });
    }
    const text = String(req.body?.text || '').trim();
    if (!text || text.length > 2000) {
        return res.status(400).json({
            error: 'Сообщение должно содержать от 1 до 2000 символов'
        });
    }
    message.text = text;
    message.editedAt = new Date().toISOString();
    saveDatabase();
    emitChannelMessageUpdate(message);
    res.json({ message });
});
// ================================
// УДАЛЕНИЕ СООБЩЕНИЙ КАНАЛОВ
// ================================
app.delete('/api/messages/:messageId', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const index = database.messages.findIndex(item => item.id === req.params.messageId);
    if (index === -1) {
        return res.status(404).json({
            error: 'Сообщение не найдено'
        });
    }
    const message = database.messages[index];
    if (message.authorId !== account.id) {
        return res.status(403).json({
            error: 'Удалять можно только свои сообщения'
        });
    }
    database.messages.splice(index, 1);
    saveDatabase();
    emitChannelMessageDelete(message.channel, message.id);
    res.json({ ok: true });
});
// ================================
// РЕАКЦИИ НА СООБЩЕНИЯ КАНАЛОВ
// ================================
app.post('/api/messages/:messageId/reactions', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const message = database.messages.find(item => item.id === req.params.messageId);
    if (!message) {
        return res.status(404).json({
            error: 'Сообщение не найдено'
        });
    }
    const emoji = normalizeEmoji(req.body?.emoji);
    if (!emoji || emoji.length > 16) {
        return res.status(400).json({
            error: 'Некорректная реакция'
        });
    }
    if (!message.reactions) {
        message.reactions = [];
    }
    const existingIndex = message.reactions.findIndex(reaction => reaction.userId === account.id &&
        reaction.emoji === emoji);
    let added = false;
    if (existingIndex !== -1) {
        message.reactions.splice(existingIndex, 1);
    }
    else {
        const userReactionCount = message.reactions.filter(reaction => reaction.userId === account.id).length;
        if (userReactionCount >= 20) {
            return res.status(400).json({
                error: 'Можно поставить не более 20 реакций на одно сообщение'
            });
        }
        message.reactions.push({
            userId: account.id,
            userName: account.name,
            emoji
        });
        added = true;
    }
    saveDatabase();
    emitChannelMessageUpdate(message);
    res.json({
        added,
        message
    });
});
// ================================
// SPIRIT 0.8 — СПИСОК ДИАЛОГОВ
// ================================
app.get('/api/dms', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const onlineIds = getOnlineAccountIds();
    const conversations = new Map();
    for (const [index, message] of database.directMessages.entries()) {
        let otherUserId = null;
        if (message.fromId === account.id) {
            otherUserId = message.toId;
        }
        else if (message.toId === account.id) {
            otherUserId = message.fromId;
        }
        if (!otherUserId)
            continue;
        const existing = conversations.get(otherUserId);
        const unreadIncrement = message.toId === account.id && !message.readAt ? 1 : 0;
        if (existing) {
            existing.lastMessage = message;
            existing.lastIndex = index;
            existing.unreadCount += unreadIncrement;
        }
        else {
            conversations.set(otherUserId, {
                lastMessage: message,
                lastIndex: index,
                unreadCount: unreadIncrement
            });
        }
    }
    const result = [...conversations.entries()]
        .sort((a, b) => b[1].lastIndex - a[1].lastIndex)
        .map(([userId, conversation]) => {
        const user = database.accounts.find(item => item.id === userId);
        if (!user)
            return null;
        return {
            user: {
                id: user.id,
                name: user.name,
                color: user.color,
                role: user.role,
                online: onlineIds.has(user.id)
            },
            lastMessage: conversation.lastMessage,
            unreadCount: conversation.unreadCount
        };
    })
        .filter((item) => item !== null);
    res.json({ conversations: result });
});
// ================================
// НЕПРОЧИТАННЫЕ СООБЩЕНИЯ
// ================================
app.get('/api/dms/unread', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const unread = {};
    for (const message of database.directMessages) {
        if (message.toId === account.id && !message.readAt) {
            unread[message.fromId] = (unread[message.fromId] || 0) + 1;
        }
    }
    res.json({ unread });
});
// ================================
// ИСТОРИЯ ДИАЛОГА
// ================================
app.get('/api/dms/:userId', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const otherUserId = req.params.userId;
    if (otherUserId === account.id) {
        return res.status(400).json({
            error: 'Нельзя открыть диалог с самим собой'
        });
    }
    const otherUser = database.accounts.find(user => user.id === otherUserId);
    if (!otherUser) {
        return res.status(404).json({
            error: 'Пользователь не найден'
        });
    }
    const messages = database.directMessages.filter(message => (message.fromId === account.id && message.toId === otherUserId) ||
        (message.fromId === otherUserId && message.toId === account.id));
    res.json({
        user: {
            id: otherUser.id,
            name: otherUser.name,
            color: otherUser.color
        },
        messages
    });
});
// ================================
// ОТПРАВКА ЛИЧНОГО СООБЩЕНИЯ
// ================================
app.post('/api/dms/:userId', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const otherUserId = req.params.userId;
    const text = String(req.body?.text || '').trim().slice(0, 2000);
    const replyToMessageId = String(req.body?.replyToMessageId || '').trim();
    if (otherUserId === account.id) {
        return res.status(400).json({
            error: 'Нельзя отправить сообщение самому себе'
        });
    }
    if (!text) {
        return res.status(400).json({
            error: 'Сообщение не может быть пустым'
        });
    }
    const otherUser = database.accounts.find(user => user.id === otherUserId);
    if (!otherUser) {
        return res.status(404).json({
            error: 'Получатель не найден'
        });
    }
    let replyTo = null;
    if (replyToMessageId) {
        const original = database.directMessages.find(item => item.id === replyToMessageId &&
            ((item.fromId === account.id && item.toId === otherUser.id) ||
                (item.fromId === otherUser.id && item.toId === account.id)));
        if (!original) {
            return res.status(404).json({
                error: 'Сообщение для ответа не найдено'
            });
        }
        replyTo = {
            messageId: original.id,
            user: original.fromName,
            text: original.text
        };
    }
    const message = {
        id: randomUUID(),
        fromId: account.id,
        toId: otherUser.id,
        fromName: account.name,
        text,
        time: formatTime(),
        readAt: null,
        editedAt: null,
        reactions: [],
        replyTo
    };
    database.directMessages.push(message);
    saveDatabase();
    io.to(`user:${account.id}`).emit('dm:message', message);
    io.to(`user:${otherUser.id}`).emit('dm:message', message);
    res.status(201).json({ message });
});
// ================================
// SPIRIT 1.0 — РЕДАКТИРОВАНИЕ ЛИЧНЫХ СООБЩЕНИЙ
// ================================
app.patch('/api/dms/:userId/:messageId', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const otherUserId = req.params.userId;
    const message = database.directMessages.find(item => item.id === req.params.messageId &&
        ((item.fromId === account.id && item.toId === otherUserId) ||
            (item.fromId === otherUserId && item.toId === account.id)));
    if (!message) {
        return res.status(404).json({
            error: 'Сообщение не найдено'
        });
    }
    if (message.fromId !== account.id) {
        return res.status(403).json({
            error: 'Редактировать можно только свои сообщения'
        });
    }
    const text = String(req.body?.text || '').trim();
    if (!text || text.length > 2000) {
        return res.status(400).json({
            error: 'Сообщение должно содержать от 1 до 2000 символов'
        });
    }
    message.text = text;
    message.editedAt = new Date().toISOString();
    saveDatabase();
    emitDmMessageUpdate(message);
    res.json({ message });
});
// ================================
// УДАЛЕНИЕ ЛИЧНЫХ СООБЩЕНИЙ
// ================================
app.delete('/api/dms/:userId/:messageId', (req, res) => {
    const account = getRequestAccount(req);
    const otherUserId = req.params.userId;
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const index = database.directMessages.findIndex(item => item.id === req.params.messageId &&
        ((item.fromId === account.id && item.toId === otherUserId) ||
            (item.fromId === otherUserId && item.toId === account.id)));
    if (index === -1) {
        return res.status(404).json({
            error: 'Сообщение не найдено'
        });
    }
    const message = database.directMessages[index];
    if (message.fromId !== account.id) {
        return res.status(403).json({
            error: 'Удалять можно только свои сообщения'
        });
    }
    database.directMessages.splice(index, 1);
    saveDatabase();
    emitDmMessageDelete(message);
    res.json({ ok: true });
});
// ================================
// РЕАКЦИИ НА ЛИЧНЫЕ СООБЩЕНИЯ
// ================================
app.post('/api/dms/:userId/:messageId/reactions', (req, res) => {
    const account = getRequestAccount(req);
    const otherUserId = req.params.userId;
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const message = database.directMessages.find(item => item.id === req.params.messageId &&
        ((item.fromId === account.id && item.toId === otherUserId) ||
            (item.fromId === otherUserId && item.toId === account.id)));
    if (!message) {
        return res.status(404).json({
            error: 'Сообщение не найдено'
        });
    }
    const emoji = normalizeEmoji(req.body?.emoji);
    if (!emoji || emoji.length > 16) {
        return res.status(400).json({
            error: 'Некорректная реакция'
        });
    }
    if (!message.reactions) {
        message.reactions = [];
    }
    const existingIndex = message.reactions.findIndex(reaction => reaction.userId === account.id &&
        reaction.emoji === emoji);
    let added = false;
    if (existingIndex !== -1) {
        message.reactions.splice(existingIndex, 1);
    }
    else {
        const userReactionCount = message.reactions.filter(reaction => reaction.userId === account.id).length;
        if (userReactionCount >= 20) {
            return res.status(400).json({
                error: 'Можно поставить не более 20 реакций на одно сообщение'
            });
        }
        message.reactions.push({
            userId: account.id,
            userName: account.name,
            emoji
        });
        added = true;
    }
    saveDatabase();
    emitDmMessageUpdate(message);
    res.json({
        added,
        message
    });
});
// ================================
// ПРОЧИТАННЫЕ СООБЩЕНИЯ
// ================================
app.post('/api/dms/:userId/read', (req, res) => {
    const account = getRequestAccount(req);
    if (!account) {
        return res.status(401).json({
            error: 'Необходима авторизация'
        });
    }
    const otherUserId = req.params.userId;
    if (!database.accounts.some(user => user.id === otherUserId)) {
        return res.status(404).json({
            error: 'Пользователь не найден'
        });
    }
    const readAt = new Date().toISOString();
    let changed = false;
    for (const message of database.directMessages) {
        if (message.fromId === otherUserId &&
            message.toId === account.id &&
            !message.readAt) {
            message.readAt = readAt;
            changed = true;
        }
    }
    if (changed) {
        saveDatabase();
        io.to(`user:${otherUserId}`).emit('dm:read', {
            userId: account.id,
            readAt
        });
    }
    res.json({ ok: true });
});
// ================================
// SOCKET.IO АВТОРИЗАЦИЯ
// ================================
io.use((socket, next) => {
    const token = String(socket.handshake.auth?.token || '');
    const account = getAccountFromToken(token);
    if (!account) {
        return next(new Error('Необходима авторизация'));
    }
    socket.data.account = publicAccount(account);
    next();
});
// ================================
// КАНАЛЫ, ЛИЧНЫЕ СООБЩЕНИЯ И ПРИСУТСТВИЕ
// ================================
io.on('connection', socket => {
    const account = socket.data.account;
    socket.join(`user:${account.id}`);
    const onlineUser = {
        id: socket.id,
        accountId: account.id,
        name: account.name,
        color: account.color
    };
    users.set(socket.id, onlineUser);
    io.emit('presence', [...new Map([...users.values()].map(user => [user.accountId, user])).values()]);
    // =================================
    // SPIRIT 0.9 — ИНДИКАТОР ПЕЧАТИ
    // =================================
    socket.on('disconnect', () => {
        const typingTo = socket.data.typingTo;
        if (typingTo) {
            io.to(`user:${typingTo}`).emit('dm:typing', {
                userId: account.id,
                isTyping: false
            });
        }
        users.delete(socket.id);
        // Проверяем, остались ли у пользователя другие подключения
        const stillOnline = [...users.values()].some(user => user.accountId === account.id);
        // Обновляем статусы у всех клиентов
        io.emit('presence', [...users.values()]);
        console.log(stillOnline
            ? `${account.name}: закрыто одно подключение`
            : `${account.name}: вышел из сети`);
    });
    // =================================
    // ПОДКЛЮЧЕНИЕ К КАНАЛУ
    // =================================
    socket.on('channel:join', async (payload) => {
        const channel = payload?.channel;
        if (!channel ||
            !database.channels.some(item => item.id === channel)) {
            return;
        }
        const previousChannel = socket.data.channel;
        if (previousChannel) {
            await socket.leave(previousChannel);
        }
        await socket.join(channel);
        socket.data.channel = channel;
        const history = database.messages.filter(message => message.channel === channel);
        socket.emit('channel:history', {
            channel,
            messages: history
        });
    });
    // =================================
    // ОТПРАВКА СООБЩЕНИЯ В КАНАЛ
    // =================================
    socket.on('chat:send', (payload) => {
        const channel = socket.data.channel;
        const text = String(payload?.text || '').trim().slice(0, 2000);
        if (!channel || !text)
            return;
        if (payload?.channel !== channel)
            return;
        if (!database.channels.some(item => item.id === channel)) {
            return;
        }
        let replyTo = null;
        if (payload.replyToMessageId) {
            const original = database.messages.find(item => item.id === payload.replyToMessageId &&
                item.channel === channel);
            if (!original)
                return;
            replyTo = {
                messageId: original.id,
                user: original.user,
                text: original.text
            };
        }
        const message = {
            id: randomUUID(),
            user: account.name,
            authorId: account.id,
            text,
            channel,
            time: formatTime(),
            editedAt: null,
            reactions: [],
            replyTo
        };
        database.messages.push(message);
        const channelMessages = database.messages.filter(item => item.channel === channel);
        if (channelMessages.length > 150) {
            const oldestIndex = database.messages.findIndex(item => item.channel === channel);
            if (oldestIndex !== -1) {
                database.messages.splice(oldestIndex, 1);
            }
        }
        saveDatabase();
        io.to(channel).emit('message', message);
    });
    // =================================
    // ОТКЛЮЧЕНИЕ
    // =================================
    socket.on('disconnect', () => {
        const typingTo = socket.data.typingTo;
        if (typingTo) {
            io.to(`user:${typingTo}`).emit('dm:typing', {
                userId: account.id,
                isTyping: false
            });
        }
        users.delete(socket.id);
        io.emit('presence', [...users.values()]);
    });
});
// ================================
// ЗАПУСК
// ================================
const port = Number(process.env.PORT || 3001);
httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Spirit server 1.0.0 is running at http://localhost:${port}`);
});
