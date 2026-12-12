"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const booking_routes_1 = __importDefault(require("./routes/booking.routes"));
const workspace_routes_1 = __importDefault(require("./routes/workspace.routes"));
const master_routes_1 = __importDefault(require("./routes/master.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const notification_routes_1 = __importDefault(require("./routes/notification.routes"));
const client_routes_1 = __importDefault(require("./routes/client.routes"));
const createApp = () => {
    const app = (0, express_1.default)();
    // За прокси (Render, Railway, nginx) нужен доверенный X-Forwarded-*
    app.set('trust proxy', 1);
    /**
     * CORS: разрешаем источники из CORS_ORIGIN и same-origin запросы
     * (когда фронтенд отдаёт этот же сервер).
     */
    const allowedOrigins = (process.env.CORS_ORIGIN ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);
    app.use((0, cors_1.default)((req, callback) => {
        const origin = req.headers.origin;
        if (!origin)
            return callback(null, { origin: true, credentials: true });
        let sameHost = false;
        try {
            sameHost = new URL(origin).host === req.headers.host;
        }
        catch {
            sameHost = false;
        }
        const allowed = sameHost || allowedOrigins.includes(origin);
        callback(allowed ? null : new Error(`CORS: источник ${origin} не разрешён`), {
            origin: allowed,
            credentials: true,
        });
    }));
    app.use(express_1.default.json({ limit: '1mb' }));
    app.get('/api/health', (_req, res) => {
        res.json({ status: 'ok', uptime: process.uptime() });
    });
    app.use('/api/auth', auth_routes_1.default);
    app.use('/api/bookings', booking_routes_1.default);
    app.use('/api/workspaces', workspace_routes_1.default);
    app.use('/api/master', master_routes_1.default);
    app.use('/api/admin', admin_routes_1.default);
    app.use('/api/notifications', notification_routes_1.default);
    app.use('/api/clients', client_routes_1.default);
    // Неизвестный API-маршрут — JSON 404 вместо HTML
    app.use('/api', (_req, res) => {
        res.status(404).json({ error: 'Метод API не найден' });
    });
    /**
     * Режим «один сервис»: если собран клиент (client/dist),
     * Express отдаёт статику и SPA-fallback на index.html.
     */
    const clientDist = process.env.CLIENT_DIST
        ? node_path_1.default.resolve(process.env.CLIENT_DIST)
        : node_path_1.default.resolve(__dirname, '../../client/dist');
    if (node_fs_1.default.existsSync(node_path_1.default.join(clientDist, 'index.html'))) {
        app.use(express_1.default.static(clientDist));
        app.use((req, res, next) => {
            if (req.method !== 'GET')
                return next();
            res.sendFile(node_path_1.default.join(clientDist, 'index.html'));
        });
        console.log(`Статика клиента подключена: ${clientDist}`);
    }
    // Единая обработка ошибок (в т.ч. отклонённых CORS-запросов)
    app.use((err, _req, res, _next) => {
        console.error(err.message);
        res.status(403).json({ error: err.message || 'Запрос отклонён' });
    });
    return app;
};
exports.createApp = createApp;
exports.default = exports.createApp;
