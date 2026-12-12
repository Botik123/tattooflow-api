"use strict";
/**
 * Расчёт свободных временных слотов кресла (ТЗ, F-04 / F-12 / 6.2).
 * Чистые функции без обращений к БД — их удобно покрыть юнит-тестами.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.dayWindow = exports.getSlotGrid = exports.getFreeSlots = exports.hasConflict = exports.intervalsOverlap = void 0;
/** Пересекаются ли два интервала (полуинтервалы [start, end)). */
const intervalsOverlap = (a, b) => a.start < b.end && b.start < a.end;
exports.intervalsOverlap = intervalsOverlap;
/** Есть ли хотя бы одно пересечение интервала с набором занятых. */
const hasConflict = (candidate, busy) => busy.some((item) => (0, exports.intervalsOverlap)(candidate, item));
exports.hasConflict = hasConflict;
/**
 * Возвращает начала свободных слотов внутри окна [dayStart, dayEnd).
 * Слот длиной stepMinutes считается свободным, если он не пересекается
 * ни с одной занятой записью / бронью кресла.
 */
const getFreeSlots = (dayStart, dayEnd, busy, stepMinutes = 60) => {
    const stepMs = stepMinutes * 60 * 1000;
    const free = [];
    // Неинформативно: слот не влезает в окно или окно пустое
    if (stepMs <= 0 || dayEnd.getTime() <= dayStart.getTime())
        return free;
    for (let cursor = dayStart.getTime(); cursor + stepMs <= dayEnd.getTime(); cursor += stepMs) {
        const slot = { start: new Date(cursor), end: new Date(cursor + stepMs) };
        if (!(0, exports.hasConflict)(slot, busy))
            free.push(slot.start);
    }
    return free;
};
exports.getFreeSlots = getFreeSlots;
/**
 * Разбивает день на слоты с пометкой занятости — удобно для сетки
 * «кресла × время» (ТЗ, 4.2).
 */
const getSlotGrid = (dayStart, dayEnd, busy, stepMinutes = 60) => {
    const stepMs = stepMinutes * 60 * 1000;
    const grid = [];
    if (stepMs <= 0 || dayEnd.getTime() <= dayStart.getTime())
        return grid;
    for (let cursor = dayStart.getTime(); cursor + stepMs <= dayEnd.getTime(); cursor += stepMs) {
        const slot = { start: new Date(cursor), end: new Date(cursor + stepMs) };
        grid.push({ start: slot.start, end: slot.end, busy: (0, exports.hasConflict)(slot, busy) });
    }
    return grid;
};
exports.getSlotGrid = getSlotGrid;
/** Окно работы коворкинга по умолчанию: 09:00–22:00 локального дня. */
const dayWindow = (date) => {
    const start = new Date(date);
    start.setHours(9, 0, 0, 0);
    const end = new Date(date);
    end.setHours(22, 0, 0, 0);
    return { start, end };
};
exports.dayWindow = dayWindow;
