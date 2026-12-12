"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getWorkspaceLoad = void 0;
const prisma_1 = require("../lib/prisma");
/** Загрузка кресел коворкинга: брони и записи на кресла (ТЗ, F-14). */
const getWorkspaceLoad = async (_req, res) => {
    try {
        const [reservations, bookings] = await Promise.all([
            prisma_1.prisma.seatReservation.findMany({
                include: { seat: true, master: { include: { user: true } } },
                orderBy: { startAt: 'asc' },
            }),
            prisma_1.prisma.booking.findMany({
                where: { seatId: { not: null } },
                include: { seat: true, master: { include: { user: true } }, client: true },
                orderBy: { startAt: 'asc' },
            }),
        ]);
        res.json({ reservations, bookings });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при получении загрузки' });
    }
};
exports.getWorkspaceLoad = getWorkspaceLoad;
