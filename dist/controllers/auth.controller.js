"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.me = exports.refresh = exports.login = exports.register = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma_1 = require("../lib/prisma");
const jwt_1 = require("../utils/jwt");
/**
 * Регистрация (ТЗ, F-19). Тело запроса уже прошло validate(registerSchema).
 */
const register = async (req, res) => {
    try {
        const { email, password, role } = req.body;
        const existingUser = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            res.status(400).json({ error: 'Пользователь с таким email уже существует' });
            return;
        }
        const user = await prisma_1.prisma.user.create({
            data: {
                email,
                password: await bcrypt_1.default.hash(password, 10),
                role,
            },
        });
        // Профиль мастера/клиента создаём сразу, чтобы он был доступен в ЛК
        if (user.role === 'MASTER') {
            await prisma_1.prisma.master.create({ data: { userId: user.id } });
        }
        else if (user.role === 'CLIENT') {
            await prisma_1.prisma.client.create({ data: { userId: user.id } });
        }
        const tokens = (0, jwt_1.generateTokens)(user.id, user.role);
        res.status(201).json({
            message: 'Пользователь успешно зарегистрирован',
            user: { id: user.id, email: user.email, role: user.role },
            ...tokens,
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при регистрации' });
    }
};
exports.register = register;
/**
 * Вход по email/паролю (ТЗ, F-19).
 */
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (!user) {
            res.status(401).json({ error: 'Неверный email или пароль' });
            return;
        }
        const isPasswordValid = await bcrypt_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            res.status(401).json({ error: 'Неверный email или пароль' });
            return;
        }
        const tokens = (0, jwt_1.generateTokens)(user.id, user.role);
        res.json({
            message: 'Вход выполнен успешно',
            user: { id: user.id, email: user.email, role: user.role },
            ...tokens,
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при входе' });
    }
};
exports.login = login;
/**
 * Обновление пары токенов по refresh-токену.
 * ТЗ, п. 5.2 / 5.5 — «JWT с истечением срока и refresh-токеном».
 */
const refresh = async (req, res) => {
    try {
        const { refreshToken } = req.body;
        let payload;
        try {
            payload = (0, jwt_1.verifyRefreshToken)(refreshToken);
        }
        catch {
            res.status(401).json({ error: 'Refresh-токен недействителен или истёк' });
            return;
        }
        const user = await prisma_1.prisma.user.findUnique({ where: { id: payload.userId } });
        if (!user) {
            res.status(401).json({ error: 'Пользователь не найден' });
            return;
        }
        const tokens = (0, jwt_1.generateTokens)(user.id, user.role);
        res.json({
            user: { id: user.id, email: user.email, role: user.role },
            ...tokens,
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при обновлении токена' });
    }
};
exports.refresh = refresh;
/**
 * Текущий пользователь — восстановление сессии и данных профиля мастера (F-21).
 */
const me = async (req, res) => {
    const userId = req.user?.userId;
    if (!userId) {
        res.status(401).json({ error: 'Неавторизован' });
        return;
    }
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: userId },
        include: { master: true },
    });
    if (!user) {
        res.status(404).json({ error: 'Пользователь не найден' });
        return;
    }
    res.json({
        id: user.id,
        email: user.email,
        role: user.role,
        master: user.master
            ? {
                id: user.master.id,
                bio: user.master.bio,
                portfolio: user.master.portfolio,
                socials: user.master.socials,
                priceList: user.master.priceList,
            }
            : null,
    });
};
exports.me = me;
