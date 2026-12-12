"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reserveSeat = exports.getWorkspaceDay = exports.getSeatSlots = exports.getSeats = void 0;
const prisma_1 = require("../lib/prisma");
const master_1 = require("../lib/master");
const slots_1 = require("../utils/slots");
/** Статусы, при которых кресло реально занято. */
const ACTIVE_STATUSES = ['PLANNED', 'CONFIRMED', 'DONE'];
/**
 * Демо-данные: при первом запуске на пустой БД создаём коворкинг с тремя креслами,
 * чтобы раздел «Коворкинг» не выглядел пустым.
 */
const ensureDefaultWorkspace = async () => {
    const workspace = await prisma_1.prisma.workspace.create({
        data: {
            name: 'Коворкинг «Чернильница»',
            seats: {
                create: [{ name: 'Кресло №1' }, { name: 'Кресло №2' }, { name: 'Кресло №3' }],
            },
        },
    });
    return workspace;
};
const getSeats = async (_req, res) => {
    try {
        let seats = await prisma_1.prisma.seat.findMany({ include: { workspace: true }, orderBy: { name: 'asc' } });
        if (seats.length === 0) {
            await ensureDefaultWorkspace();
            seats = await prisma_1.prisma.seat.findMany({ include: { workspace: true }, orderBy: { name: 'asc' } });
        }
        res.json(seats);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при получении кресел' });
    }
};
exports.getSeats = getSeats;
/** Занятые интервалы кресла: записи мастеров + брони кресла. */
const collectBusyIntervals = async (seatIds, from, to) => {
    const [bookings, reservations] = await Promise.all([
        prisma_1.prisma.booking.findMany({
            where: {
                seatId: { in: seatIds },
                status: { in: ACTIVE_STATUSES },
                startAt: { lt: to },
                endAt: { gt: from },
            },
            select: { seatId: true, startAt: true, endAt: true },
        }),
        prisma_1.prisma.seatReservation.findMany({
            where: { seatId: { in: seatIds }, startAt: { lt: to }, endAt: { gt: from } },
            select: { seatId: true, startAt: true, endAt: true },
        }),
    ]);
    return [...bookings, ...reservations].map((item) => ({
        seatId: item.seatId,
        start: item.startAt,
        end: item.endAt,
    }));
};
/**
 * Свободные слоты одного кресла на день (ТЗ, F-12 / 6.2).
 */
const getSeatSlots = async (req, res) => {
    try {
        const seatId = String(req.params.seatId);
        const rawDate = typeof req.query.date === 'string' ? req.query.date : undefined;
        const seat = await prisma_1.prisma.seat.findUnique({ where: { id: seatId }, include: { workspace: true } });
        if (!seat)
            return res.status(404).json({ error: 'Кресло не найдено' });
        const day = rawDate ? new Date(`${rawDate}T00:00:00`) : new Date();
        if (Number.isNaN(day.getTime())) {
            return res.status(400).json({ error: 'Некорректная дата' });
        }
        const { start, end } = (0, slots_1.dayWindow)(day);
        const busy = await collectBusyIntervals([seatId], start, end);
        res.json({
            seatId: seat.id,
            seatName: seat.name,
            workspaceName: seat.workspace.name,
            date: rawDate ?? day.toISOString().slice(0, 10),
            busy: busy.map(({ start: s, end: e }) => ({ start: s, end: e })),
            freeSlots: (0, slots_1.getFreeSlots)(start, end, busy, 60),
            grid: (0, slots_1.getSlotGrid)(start, end, busy, 60),
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при расчёте свободных слотов' });
    }
};
exports.getSeatSlots = getSeatSlots;
/**
 * Сетка «кресла × время» на день (ТЗ, 4.2 / F-14).
 */
const getWorkspaceDay = async (req, res) => {
    try {
        const rawDate = typeof req.query.date === 'string' ? req.query.date : undefined;
        const day = rawDate ? new Date(`${rawDate}T00:00:00`) : new Date();
        if (Number.isNaN(day.getTime())) {
            return res.status(400).json({ error: 'Некорректная дата' });
        }
        const { start, end } = (0, slots_1.dayWindow)(day);
        const workspaces = await prisma_1.prisma.workspace.findMany({
            include: { seats: { orderBy: { name: 'asc' } } },
            orderBy: { name: 'asc' },
        });
        const seats = workspaces.flatMap((w) => w.seats.map((s) => ({ seat: s, workspaceName: w.name })));
        const busy = await collectBusyIntervals(seats.map((s) => s.seat.id), start, end);
        const grid = (0, slots_1.getSlotGrid)(start, end, [], 60);
        res.json({
            date: rawDate ?? day.toISOString().slice(0, 10),
            grid,
            seats: seats.map(({ seat, workspaceName }) => ({
                seatId: seat.id,
                seatName: seat.name,
                workspaceName,
                slots: grid.map((slot) => ({
                    start: slot.start,
                    busy: (0, slots_1.hasConflict)(slot, busy.filter((b) => b.seatId === seat.id)),
                })),
            })),
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при загрузке расписания коворкинга' });
    }
};
exports.getWorkspaceDay = getWorkspaceDay;
/**
 * Бронирование кресла мастером на слот с проверкой занятости (ТЗ, F-13).
 */
const reserveSeat = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const seatId = String(req.params.seatId);
        const { startAt, endAt } = req.body;
        const seat = await prisma_1.prisma.seat.findUnique({ where: { id: seatId } });
        if (!seat)
            return res.status(404).json({ error: 'Кресло не найдено' });
        const start = new Date(startAt);
        const end = new Date(endAt);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
            return res.status(400).json({ error: 'Некорректный интервал времени' });
        }
        const busy = await collectBusyIntervals([seatId], start, end);
        if ((0, slots_1.hasConflict)({ start, end }, busy)) {
            return res.status(409).json({ error: 'Кресло уже занято на это время' });
        }
        const reservation = await prisma_1.prisma.seatReservation.create({
            data: { seatId, masterId: master.id, startAt: start, endAt: end },
        });
        res.status(201).json({ message: 'Кресло забронировано', reservation });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при бронировании кресла' });
    }
};
exports.reserveSeat = reserveSeat;
