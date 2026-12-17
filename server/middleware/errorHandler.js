const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
    let message = err.message || 'Internal Server Error';

    // Mongoose duplicate key error (e.g. duplicate email)
    if (err.code === 11000) {
        statusCode = 409;
        const field = Object.keys(err.keyPattern || {})[0];
        message = field === 'email'
            ? 'An account with this email already exists. Please log in.'
            : 'A record with this value already exists.';
    } else if (err.name === 'ValidationError') {
        statusCode = 400;
        const firstError = Object.values(err.errors || {})[0];
        message = firstError?.message || 'Validation failed. Please check your input.';
    } else if (err.name === 'CastError') {
        statusCode = 400;
        message = 'Invalid resource identifier.';
    } else if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Not authorized — invalid token.';
    } else if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Session expired. Please log in again.';
    } else if (err.message === 'Not allowed by CORS') {
        statusCode = 403;
    } else if (statusCode === 500 && process.env.NODE_ENV === 'production') {
        message = 'Something went wrong on the server. Please try again later.';
    }

    res.status(statusCode).json({
        message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
    });
};

module.exports = {
    errorHandler,
};
