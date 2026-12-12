"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveMaster = void 0;
const prisma_1 = require("./prisma");
/**
 * Возвращает профиль мастера текущего пользователя.
 * Если пользователь не авторизован или профиля нет — сам отправляет
 * ответ 401/404 и возвращает null, чтобы вызывающий код просто вышел.
 */
const resolveMaster = async (req, res) => {
    const userId = req.user?.userId;
    if (!userId) {
        res.status(401).json({ error: 'Неавторизован' });
        return null;
    }
    const master = await prisma_1.prisma.master.findUnique({ where: { userId } });
    if (!master) {
        res.status(404).json({ error: 'Профиль мастера не найден' });
        return null;
    }
    return master;
};
exports.resolveMaster = resolveMaster;
