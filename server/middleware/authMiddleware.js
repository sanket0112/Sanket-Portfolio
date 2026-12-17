const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');

/**
 * Extract Bearer token from Authorization header.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
const extractBearerToken = (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.split(' ')[1]?.trim() || null;
    }
    return null;
};

/**
 * Map JWT verification errors to consistent 401 responses.
 */
const handleJwtError = (error, res, next, expiredMessage, invalidMessage) => {
    res.status(401);
    if (error.name === 'TokenExpiredError') {
        return next(new Error(expiredMessage));
    }
    return next(new Error(invalidMessage));
};

/**
 * Middleware: Protect user routes — verifies JWT, loads User, and enforces block status.
 */
const protect = async (req, res, next) => {
    const token = extractBearerToken(req);

    if (!token) {
        res.status(401);
        return next(new Error('Not authorized — no token provided'));
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role && decoded.role !== 'user') {
            res.status(403);
            return next(new Error('Not authorized — user account required'));
        }

        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user) {
            res.status(401);
            return next(new Error('Not authorized — user no longer exists'));
        }

        if (req.user.isBlocked) {
            res.status(403);
            return next(new Error('Your account has been blocked by the Administrator. Please contact support.'));
        }

        return next();
    } catch (error) {
        return handleJwtError(
            error,
            res,
            next,
            'Session expired. Please log in again.',
            'Not authorized — invalid token'
        );
    }
};

/**
 * Middleware: Admin-only route protection.
 * Verifies JWT signature, enforces role === 'admin', and confirms Admin exists in MongoDB.
 */
const adminProtect = async (req, res, next) => {
    const token = extractBearerToken(req);

    if (!token) {
        res.status(401);
        return next(new Error('Not authorized — no token provided'));
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== 'admin') {
            res.status(403);
            return next(new Error('Access denied — administrator privileges required'));
        }

        const admin = await Admin.findById(decoded.id).select('-password');
        if (!admin) {
            res.status(401);
            return next(new Error('Not authorized — admin account no longer exists'));
        }

        req.admin = admin;
        return next();
    } catch (error) {
        return handleJwtError(
            error,
            res,
            next,
            'Admin session expired. Please log in again.',
            'Not authorized — invalid admin token'
        );
    }
};

module.exports = { protect, adminProtect };
