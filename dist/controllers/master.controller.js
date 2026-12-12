"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateProfile = exports.getProfile = void 0;
const prisma_1 = require("../lib/prisma");
const master_1 = require("../lib/master");
/** Профиль мастера: bio, портфолио, соцсети, прайс (ТЗ, F-20). */
const getProfile = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: master.userId },
            select: { email: true },
        });
        res.json({
            email: user?.email ?? '',
            bio: master.bio ?? '',
            portfolio: master.portfolio,
            priceList: master.priceList ?? {},
            socials: master.socials ?? {},
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при получении профиля' });
    }
};
exports.getProfile = getProfile;
const updateProfile = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const { bio, portfolio, priceList, socials } = req.body;
        // Обновляем только переданные поля, чтобы не затереть остальные
        const updated = await prisma_1.prisma.master.update({
            where: { id: master.id },
            data: {
                ...(bio !== undefined ? { bio } : {}),
                ...(portfolio !== undefined ? { portfolio } : {}),
                ...(priceList !== undefined ? { priceList } : {}),
                ...(socials !== undefined ? { socials } : {}),
            },
        });
        res.json({ message: 'Профиль обновлён', master: updated });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при обновлении профиля' });
    }
};
exports.updateProfile = updateProfile;
