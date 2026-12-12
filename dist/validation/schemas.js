"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateProfileSchema = exports.updateDepositSchema = exports.updateStatusSchema = exports.reserveSeatSchema = exports.updateBookingSchema = exports.createBookingSchema = exports.refreshSchema = exports.loginSchema = exports.registerSchema = exports.depositStatusSchema = exports.bookingStatusSchema = exports.roleSchema = void 0;
const zod_1 = require("zod");
/**
 * Схемы валидации входных данных (ТЗ, п. 5.5 — «валидация входных данных»).
 * Zod отсекает мусорные запросы до обращения к БД.
 */
exports.roleSchema = zod_1.z.enum(['MASTER', 'CLIENT', 'ADMIN']);
exports.bookingStatusSchema = zod_1.z.enum(['PLANNED', 'CONFIRMED', 'DONE', 'CANCELLED', 'NO_SHOW']);
exports.depositStatusSchema = zod_1.z.enum(['PENDING', 'PAID', 'REFUNDED']);
/** ISO-строка даты/времени; принимаются и UTC (Z), и смещение. */
const isoDateTime = zod_1.z.iso.datetime({ offset: true });
exports.registerSchema = zod_1.z.object({
    email: zod_1.z.email('Некорректный email'),
    password: zod_1.z.string().min(6, 'Пароль должен быть не короче 6 символов'),
    role: exports.roleSchema.default('CLIENT'),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.email('Некорректный email'),
    password: zod_1.z.string().min(1, 'Введите пароль'),
});
exports.refreshSchema = zod_1.z.object({
    refreshToken: zod_1.z.string().min(1, 'Отсутствует refresh-токен'),
});
/** Базовая схема записи без refine, чтобы её можно было сделать partial(). */
const bookingObjectSchema = zod_1.z.object({
    clientName: zod_1.z.string().trim().min(2, 'Укажите имя клиента'),
    clientPhone: zod_1.z.string().trim().min(5, 'Укажите телефон клиента'),
    serviceName: zod_1.z.string().trim().min(1).default('Тату-сеанс'),
    duration: zod_1.z.number().int().min(15).max(1440).default(120),
    startAt: isoDateTime,
    endAt: isoDateTime,
    price: zod_1.z.number().nonnegative().default(0),
    depositAmount: zod_1.z.number().nonnegative().default(0),
    seatId: zod_1.z.string().trim().min(1).optional(),
});
const endAfterStart = (data) => !data.startAt || !data.endAt || new Date(data.endAt).getTime() > new Date(data.startAt).getTime();
exports.createBookingSchema = bookingObjectSchema.refine(endAfterStart, {
    message: 'Время окончания должно быть позже времени начала',
    path: ['endAt'],
});
exports.updateBookingSchema = bookingObjectSchema.partial();
exports.reserveSeatSchema = zod_1.z
    .object({
    startAt: isoDateTime,
    endAt: isoDateTime,
})
    .refine((data) => new Date(data.endAt).getTime() > new Date(data.startAt).getTime(), {
    message: 'Время окончания должно быть позже времени начала',
    path: ['endAt'],
});
exports.updateStatusSchema = zod_1.z.object({
    status: exports.bookingStatusSchema,
});
exports.updateDepositSchema = zod_1.z.object({
    status: exports.depositStatusSchema,
});
exports.updateProfileSchema = zod_1.z.object({
    bio: zod_1.z.string().max(2000).optional(),
    portfolio: zod_1.z.array(zod_1.z.string().trim().min(1)).max(50).optional(),
    socials: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional(),
    priceList: zod_1.z.record(zod_1.z.string(), zod_1.z.number().nonnegative()).optional(),
});
