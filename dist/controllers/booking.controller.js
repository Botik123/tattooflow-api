"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cancelBooking = exports.updateBooking = exports.updateBookingStatus = exports.updateDepositStatus = exports.getBookings = exports.createBooking = void 0;
const prisma_1 = require("../lib/prisma");
const master_1 = require("../lib/master");
/** Статусы, при которых запись занимает время мастера и кресла. */
const ACTIVE_STATUSES = ['PLANNED', 'CONFIRMED', 'DONE'];
/** Единый формат записи для клиента. */
const toBookingDto = (b) => ({
    id: b.id,
    clientId: b.client.id,
    clientName: b.client.notes || 'Без имени',
    clientPhone: b.client.phone,
    serviceId: b.service.id,
    serviceName: b.service.name,
    duration: b.service.duration,
    price: Number(b.service.price),
    startAt: b.startAt,
    endAt: b.endAt,
    status: b.status,
    depositAmount: b.deposit ? Number(b.deposit.amount) : 0,
    depositStatus: b.deposit?.status ?? 'PENDING',
    seatId: b.seatId,
    seatName: b.seat?.name ?? null,
});
/** Запись, принадлежащая мастеру (или null, если чужая/не существует). */
const findOwnBooking = (masterId, bookingId) => prisma_1.prisma.booking.findFirst({
    where: { id: bookingId, masterId },
    include: { service: true },
});
/**
 * Ищет конфликт по времени: занятость мастера и (опционально) кресла.
 * Возвращает 'master', 'seat' или null, если слот свободен.
 */
const findConflict = async ({ masterId, seatId, start, end, excludeBookingId, }) => {
    const exclude = excludeBookingId ? { id: { not: excludeBookingId } } : {};
    const masterBusy = await prisma_1.prisma.booking.findFirst({
        where: {
            ...exclude,
            masterId,
            status: { in: ACTIVE_STATUSES },
            startAt: { lt: end },
            endAt: { gt: start },
        },
    });
    if (masterBusy)
        return 'master';
    if (seatId) {
        const seatBusy = await prisma_1.prisma.booking.findFirst({
            where: {
                ...exclude,
                seatId,
                status: { in: ACTIVE_STATUSES },
                startAt: { lt: end },
                endAt: { gt: start },
            },
        });
        if (seatBusy)
            return 'seat';
    }
    return null;
};
const createBooking = async (req, res) => {
    try {
        const { clientName, clientPhone, startAt, endAt, serviceName, duration, price, depositAmount, seatId, } = req.body;
        const userId = req.user?.userId;
        if (!userId)
            return res.status(401).json({ error: 'Неавторизован' });
        const master = await prisma_1.prisma.master.findUnique({ where: { userId } });
        if (!master) {
            const newMaster = await prisma_1.prisma.master.create({ data: { userId } });
            return res
                .status(201)
                .json({ message: 'Профиль мастера создан, попробуйте снова', masterId: newMaster.id });
        }
        let client = await prisma_1.prisma.client.findFirst({ where: { phone: clientPhone } });
        if (!client) {
            const clientUser = await prisma_1.prisma.user.create({
                data: {
                    email: `${clientPhone}@temp.client`,
                    password: 'temp_password',
                    role: 'CLIENT',
                    client: {
                        create: {
                            phone: clientPhone,
                            notes: `Создан автоматически: ${clientName}`,
                        },
                    },
                },
                include: { client: true },
            });
            client = clientUser.client;
        }
        // Услуга переиспользуется, а не создаётся заново на каждую запись
        const service = (await prisma_1.prisma.service.findFirst({ where: { masterId: master.id, name: serviceName } })) ??
            (await prisma_1.prisma.service.create({
                data: {
                    name: serviceName || 'Тату-сеанс',
                    duration: duration || 120,
                    price: price || 0,
                    masterId: master.id,
                },
            }));
        const conflict = await findConflict({
            masterId: master.id,
            seatId,
            start: new Date(startAt),
            end: new Date(endAt),
        });
        if (conflict === 'master') {
            return res.status(400).json({ error: 'На это время у вас уже есть запись' });
        }
        if (conflict === 'seat') {
            return res.status(400).json({ error: 'Это кресло уже занято на выбранное время' });
        }
        const booking = await prisma_1.prisma.booking.create({
            data: {
                masterId: master.id,
                clientId: client.id,
                serviceId: service.id,
                seatId: seatId || null,
                startAt: new Date(startAt),
                endAt: new Date(endAt),
                deposit: depositAmount
                    ? { create: { amount: depositAmount, status: 'PENDING' } }
                    : undefined,
            },
            include: { deposit: true },
        });
        res.status(201).json({ message: 'Запись создана', booking });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при создании записи' });
    }
};
exports.createBooking = createBooking;
const getBookings = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const bookings = await prisma_1.prisma.booking.findMany({
            where: { masterId: master.id },
            include: { client: true, service: true, deposit: true, seat: true },
            orderBy: { startAt: 'asc' },
        });
        res.json(bookings.map(toBookingDto));
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при получении записей' });
    }
};
exports.getBookings = getBookings;
const updateDepositStatus = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const booking = await prisma_1.prisma.booking.findFirst({
            where: { id: String(req.params.bookingId), masterId: master.id },
            include: { deposit: true },
        });
        if (!booking?.deposit) {
            return res.status(404).json({ error: 'Депозит для этой записи не найден' });
        }
        const deposit = await prisma_1.prisma.deposit.update({
            where: { id: booking.deposit.id },
            data: { status: req.body.status },
        });
        res.json({ message: 'Статус депозита обновлён', deposit });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при обновлении депозита' });
    }
};
exports.updateDepositStatus = updateDepositStatus;
/** Смена статуса записи (ТЗ, F-05). */
const updateBookingStatus = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const booking = await findOwnBooking(master.id, String(req.params.bookingId));
        if (!booking)
            return res.status(404).json({ error: 'Запись не найдена' });
        const updated = await prisma_1.prisma.booking.update({
            where: { id: booking.id },
            data: { status: req.body.status },
        });
        res.json({ message: 'Статус записи обновлён', status: updated.status });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при обновлении статуса записи' });
    }
};
exports.updateBookingStatus = updateBookingStatus;
/** Редактирование записи (ТЗ, F-03) с повторной проверкой конфликтов. */
const updateBooking = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const booking = await findOwnBooking(master.id, String(req.params.bookingId));
        if (!booking)
            return res.status(404).json({ error: 'Запись не найдена' });
        const { startAt, endAt, serviceName, duration, price, depositAmount, seatId } = req.body;
        const nextStart = startAt ? new Date(startAt) : booking.startAt;
        const nextEnd = endAt ? new Date(endAt) : booking.endAt;
        if (nextEnd <= nextStart) {
            return res.status(400).json({ error: 'Время окончания должно быть позже времени начала' });
        }
        const conflict = await findConflict({
            masterId: master.id,
            seatId,
            start: nextStart,
            end: nextEnd,
            excludeBookingId: booking.id,
        });
        if (conflict === 'master') {
            return res.status(400).json({ error: 'На это время у вас уже есть запись' });
        }
        if (conflict === 'seat') {
            return res.status(400).json({ error: 'Это кресло уже занято на выбранное время' });
        }
        const updated = await prisma_1.prisma.$transaction(async (tx) => {
            if (serviceName || duration || price !== undefined) {
                await tx.service.update({
                    where: { id: booking.serviceId },
                    data: {
                        name: serviceName ?? booking.service.name,
                        duration: duration ?? booking.service.duration,
                        price: price ?? booking.service.price,
                    },
                });
            }
            return tx.booking.update({
                where: { id: booking.id },
                data: {
                    startAt: nextStart,
                    endAt: nextEnd,
                    ...(seatId !== undefined ? { seatId: seatId || null } : {}),
                },
                include: { client: true, deposit: true, service: true, seat: true },
            });
        });
        if (depositAmount !== undefined) {
            if (updated.deposit) {
                await prisma_1.prisma.deposit.update({
                    where: { id: updated.deposit.id },
                    data: { amount: depositAmount },
                });
            }
            else if (depositAmount > 0) {
                await prisma_1.prisma.deposit.create({
                    data: { bookingId: updated.id, amount: depositAmount, status: 'PENDING' },
                });
            }
        }
        res.json({ message: 'Запись обновлена', booking: toBookingDto(updated) });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при редактировании записи' });
    }
};
exports.updateBooking = updateBooking;
/** Отмена записи (ТЗ, F-03). */
const cancelBooking = async (req, res) => {
    try {
        const master = await (0, master_1.resolveMaster)(req, res);
        if (!master)
            return;
        const booking = await findOwnBooking(master.id, String(req.params.bookingId));
        if (!booking)
            return res.status(404).json({ error: 'Запись не найдена' });
        await prisma_1.prisma.booking.update({
            where: { id: booking.id },
            data: { status: 'CANCELLED' },
        });
        res.json({ message: 'Запись отменена', status: 'CANCELLED' });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при отмене записи' });
    }
};
exports.cancelBooking = cancelBooking;
