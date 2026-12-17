const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');
const { seedAdmin } = require('./adminController');

// ── Helpers ────────────────────────────────────────────────────────────────────

const EMAIL_REGEX = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{8,}$/;

/**
 * Generate a signed JWT for a given account ID and role.
 * @param {string} id - MongoDB _id
 * @param {'user'|'admin'} role
 * @returns {string} signed JWT
 */
const generateToken = (id, role = 'user') => {
    return jwt.sign({ id, role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });
};

/**
 * Evaluate password strength.
 * Requires: 8+ non-whitespace chars, uppercase, lowercase, digit, special char.
 * @param {string} password
 * @returns {boolean}
 */
const isStrongPassword = (password) => {
    return typeof password === 'string' && STRONG_PASSWORD_REGEX.test(password);
};

// ── Register ───────────────────────────────────────────────────────────────────

/**
 * @desc    Register a new user
 * @route   POST /api/users/register
 * @access  Public
 */
const registerUser = async (req, res, next) => {
    try {
        const { name, email, password, confirmPassword } = req.body;

        // ── Field presence & type validation ──
        if (
            typeof name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            typeof confirmPassword !== 'string' ||
            !name.trim() ||
            !email.trim() ||
            !password ||
            !confirmPassword
        ) {
            res.status(400);
            return next(new Error('All fields are required: name, email, password, confirmPassword'));
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // ── Name validation ──
        if (normalizedName.length < 2) {
            res.status(400);
            return next(new Error('Name must be at least 2 characters long'));
        }
        if (normalizedName.length > 50) {
            res.status(400);
            return next(new Error('Name cannot exceed 50 characters'));
        }

        // ── Email format validation ──
        if (!EMAIL_REGEX.test(normalizedEmail)) {
            res.status(400);
            return next(new Error('Please enter a valid email address'));
        }

        // ── Password match ──
        if (password !== confirmPassword) {
            res.status(400);
            return next(new Error('Passwords do not match'));
        }

        // ── Password strength ──
        if (!isStrongPassword(password)) {
            res.status(400);
            return next(new Error(
                'Password must be at least 8 characters (no spaces) and include uppercase, lowercase, a number, and a special character'
            ));
        }

        // ── Prevent registering with reserved admin email ──
        const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        if (adminEmail && normalizedEmail === adminEmail) {
            res.status(409);
            return next(new Error('An account with this email already exists. Please log in.'));
        }

        // ── Duplicate email check ──
        const userExists = await User.findOne({ email: normalizedEmail });
        if (userExists) {
            res.status(409);
            return next(new Error('An account with this email already exists. Please log in.'));
        }

        // ── Hash password ──
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // ── Create user (explicitly enforce role: 'user', never from req.body) ──
        const user = await User.create({
            name: normalizedName,
            email: normalizedEmail,
            password: hashedPassword,
            role: 'user',
            isBlocked: false
        });

        return res.status(201).json({
            message: 'Registration successful! You can now log in.',
            email: user.email,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        next(error);
    }
};

// ── Login ──────────────────────────────────────────────────────────────────────

/**
 * @desc    Authenticate user (or seeded admin) and return JWT
 * @route   POST /api/users/login
 * @access  Public
 */
const loginUser = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
            res.status(400);
            return next(new Error('Email and password are required'));
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            res.status(400);
            return next(new Error('Please enter a valid email address'));
        }

        // ── Check if admin is attempting login via user route ──
        const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        if (configuredAdminEmail && normalizedEmail === configuredAdminEmail) {
            await seedAdmin();
            const admin = await Admin.findOne({ email: normalizedEmail });
            if (admin) {
                const isAdminMatch = await admin.matchPassword(password);
                if (!isAdminMatch) {
                    res.status(401);
                    return next(new Error('Invalid email or password.'));
                }
                return res.status(200).json({
                    _id: admin._id,
                    name: 'Admin',
                    email: admin.email,
                    role: 'admin',
                    isAdmin: true,
                    token: generateToken(admin._id, 'admin'),
                    message: 'Welcome back, Admin!'
                });
            }
        }

        // ── Find user by email ──
        const user = await User.findOne({ email: normalizedEmail });

        // ── User does not exist ──
        if (!user) {
            res.status(404);
            return next(new Error('Account not found. Please create an account first.'));
        }

        // ── Account blocked ──
        if (user.isBlocked) {
            res.status(403);
            return next(new Error('Your account has been blocked by the Administrator. Please contact support.'));
        }

        // ── Password comparison (bcrypt) ──
        const isPasswordMatch = await user.matchPassword(password);
        if (!isPasswordMatch) {
            res.status(401);
            return next(new Error('Invalid email or password.'));
        }

        // ── All checks passed — issue JWT ──
        return res.status(200).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role || 'user',
            isAdmin: false,
            token: generateToken(user._id, 'user'),
            message: 'Welcome back!'
        });
    } catch (error) {
        next(error);
    }
};

// ── Get Current User ───────────────────────────────────────────────────────────

/**
 * @desc    Get logged-in user profile
 * @route   GET /api/users/me
 * @access  Private
 */
const getMe = async (req, res) => {
    return res.status(200).json({
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role || 'user',
        isBlocked: req.user.isBlocked,
        isAdmin: false
    });
};

module.exports = {
    registerUser,
    loginUser,
    getMe
};
