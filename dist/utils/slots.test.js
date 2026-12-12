"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const slots_1 = require("./slots");
const at = (hours, minutes = 0) => new Date(2026, 0, 15, hours, minutes, 0, 0);
const range = (from, to) => ({ start: at(from), end: at(to) });
describe('intervalsOverlap', () => {
    it('находит пересечение', () => {
        expect((0, slots_1.intervalsOverlap)(range(10, 12), range(11, 13))).toBe(true);
    });
    it('считает стыкующиеся интервалы свободными ([start, end))', () => {
        expect((0, slots_1.intervalsOverlap)(range(10, 12), range(12, 14))).toBe(false);
    });
});
describe('hasConflict', () => {
    it('возвращает false, если занятых интервалов нет', () => {
        expect((0, slots_1.hasConflict)(range(10, 11), [])).toBe(false);
    });
    it('возвращает true при полном вхождении в занятый интервал', () => {
        expect((0, slots_1.hasConflict)(range(10, 11), [range(9, 18)])).toBe(true);
    });
});
describe('getFreeSlots', () => {
    it('возвращает все слоты рабочего дня, если кресло свободно', () => {
        const free = (0, slots_1.getFreeSlots)(at(9), at(13), [], 60);
        expect(free.map((d) => d.getHours())).toEqual([9, 10, 11, 12]);
    });
    it('вырезает занятый слот и только его', () => {
        const free = (0, slots_1.getFreeSlots)(at(9), at(13), [range(10, 11)], 60);
        expect(free.map((d) => d.getHours())).toEqual([9, 11, 12]);
    });
    it('вырезает несколько занятых слотов подряд', () => {
        const free = (0, slots_1.getFreeSlots)(at(9), at(15), [range(9, 12), range(13, 14)], 60);
        expect(free.map((d) => d.getHours())).toEqual([12, 14]);
    });
    it('учитывает дробную длительность: 30-минутные слоты', () => {
        const busy = { start: at(10), end: at(10, 30) };
        const free = (0, slots_1.getFreeSlots)(at(10), at(12), [busy], 30);
        // 4 слота по 30 минут, занят первый -> остаётся 3
        expect(free).toHaveLength(3);
        expect(free[0].getMinutes()).toBe(30);
    });
    it('возвращает пустой массив для некорректного окна', () => {
        expect((0, slots_1.getFreeSlots)(at(13), at(9), [], 60)).toEqual([]);
        expect((0, slots_1.getFreeSlots)(at(9), at(13), [], 0)).toEqual([]);
    });
});
describe('getSlotGrid', () => {
    it('размечает занятость каждого слота', () => {
        const grid = (0, slots_1.getSlotGrid)(at(9), at(12), [range(10, 11)], 60);
        expect(grid.map((s) => s.busy)).toEqual([false, true, false]);
    });
});
describe('dayWindow', () => {
    it('строит окно 09:00–22:00', () => {
        const { start, end } = (0, slots_1.dayWindow)(at(15, 30));
        expect(start.getHours()).toBe(9);
        expect(end.getHours()).toBe(22);
    });
});
