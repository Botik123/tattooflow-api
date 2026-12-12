"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = void 0;
/**
 * Middleware валидации тела запроса по zod-схеме (ТЗ, п. 5.5).
 * При ошибке возвращает 400 с перечнем проблем, иначе кладёт
 * нормализованные данные обратно в req.body.
 */
const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
        const details = result.error.issues.map((issue) => ({
            field: issue.path.join('.') || 'body',
            message: issue.message,
        }));
        res.status(400).json({ error: 'Ошибка валидации данных', details });
        return;
    }
    req.body = result.data;
    next();
};
exports.validate = validate;
