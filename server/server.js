require('dotenv').config();

// ── Environment Verification ──────────────────────────────────────────────────
const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);
if (missingEnvVars.length > 0) {
    console.error('\x1b[31m%s\x1b[0m', 'CRITICAL CONFIGURATION ERROR: Missing required environment variables:');
    missingEnvVars.forEach(envVar => console.error('\x1b[31m%s\x1b[0m', ` - ${envVar}`));
    console.error('\x1b[33m%s\x1b[0m', 'Please check your server/.env configuration and restart.');
    process.exit(1);
}

if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('\x1b[33m%s\x1b[0m', 'WARNING: EMAIL_USER or EMAIL_PASS not set. Contact form email delivery will be unavailable.');
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

// Trust first proxy (Render / Vercel / reverse proxies) so rate-limit & IP work accurately
app.set('trust proxy', 1);

// ── Security: HTTP Headers ─────────────────────────────────────────────────────
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// ── CORS Configuration ─────────────────────────────────────────────────────────
const envFrontendOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const allowedOrigins = [
    'https://sanket-portfolio-fawn.vercel.app',
    'https://sanket-portfolio.vercel.app',
    ...envFrontendOrigins
];

if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.push(
        'http://localhost:5173',
        'http://localhost:3000',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:3000'
    );
}

const vercelPreviewRegex = /^https:\/\/sanket-portfolio(?:-[a-z0-9-]+)?\.vercel\.app$/i;

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (e.g. curl, Postman, server-to-server)
        if (!origin) return callback(null, true);

        const normalizedOrigin = origin.replace(/\/+$/, '');

        if (allowedOrigins.includes(normalizedOrigin) || vercelPreviewRegex.test(normalizedOrigin)) {
            return callback(null, true);
        }

        return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ── Body Parsing ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));      // Prevent huge payload attacks
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// ── Data Sanitization ──────────────────────────────────────────────────────────
app.use(mongoSanitize());  // Prevent MongoDB operator injection ($where, $gt, etc.)
app.use(xss());            // Strip XSS from request body, query, params

// ── Global Rate Limiter ────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,                  // Max 200 requests per window per IP
    message: { message: 'Too many requests from this IP, please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false
});
app.use('/api', globalLimiter);

// ── Health Check Routes ────────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.status(200).json({ status: 'ok', service: 'sanket-portfolio-api' });
});

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// ── Routes ─────────────────────────────────────────────────────────────────────
app.use('/api/users',     require('./routes/userRoutes'));
app.use('/api/projects',  require('./routes/projectRoutes'));
app.use('/api/messages',  require('./routes/messageRoutes'));
app.use('/api/admin',     require('./routes/adminRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));
app.use('/api/resume',    require('./routes/resumeRoutes'));
app.use('/api/chatbot',   require('./chatbot/chatbotRoutes'));

// ── Error Handler ──────────────────────────────────────────────────────────────
app.use(errorHandler);

// ── Start Server ───────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
connectDB()
    .then(() => {
        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

        // Handle port conflicts (EADDRINUSE)
        server.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.error('\x1b[31m%s\x1b[0m', `CRITICAL ERROR: Port ${PORT} is already in use.`);
                console.error('\x1b[33m%s\x1b[0m', `Another instance of this server is already running on port ${PORT}, or another process is using it.`);
                console.error('\x1b[33m%s\x1b[0m', 'Please stop the other process and restart the server.');
                process.exit(1);
            } else {
                console.error('\x1b[31m%s\x1b[0m', `Server Error: ${error.message}`);
                process.exit(1);
            }
        });
    })
    .catch((error) => {
        console.error('\x1b[31m%s\x1b[0m', 'CRITICAL ERROR: Database connection failed. Server not started.');
        console.error('\x1b[31m%s\x1b[0m', `Error: ${error.message}`);
        process.exit(1);
    });
