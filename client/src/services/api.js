import axios from 'axios';

/**
 * Normalize VITE_API_BASE_URL so both:
 * - "https://sanket-portfolio-vwfq.onrender.com"
 * - "https://sanket-portfolio-vwfq.onrender.com/api"
 * - undefined (local Vite proxy "/api")
 * resolve to a clean base URL ending in "/api".
 */
const resolveApiBaseUrl = () => {
    const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    if (!raw) return '/api';
    return raw.endsWith('/api') ? raw : `${raw}/api`;
};

export const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json'
    }
});

/**
 * Attach Bearer JWT automatically from localStorage when not explicitly supplied.
 */
api.interceptors.request.use(
    (config) => {
        if (!config.headers.Authorization) {
            const adminToken = localStorage.getItem('adminToken');
            const userToken = localStorage.getItem('userToken');
            const token = adminToken || userToken;
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

/**
 * Normalize network/server errors and handle expired/invalid/blocked sessions.
 */
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (!error.response) {
            error.userMessage =
                error.code === 'ECONNABORTED'
                    ? 'The server took too long to respond. Please try again.'
                    : 'Unable to reach the server. Please check your connection or try again later.';
            return Promise.reject(error);
        }

        const status = error.response.status;
        const requestUrl = error.config?.url || '';
        const isAuthSubmission =
            requestUrl.includes('/users/login') ||
            requestUrl.includes('/users/register') ||
            requestUrl.includes('/admin/login');

        if (!isAuthSubmission && (status === 401 || (status === 403 && error.response.data?.message?.toLowerCase().includes('blocked')))) {
            localStorage.removeItem('userToken');
            localStorage.removeItem('adminToken');
            localStorage.removeItem('userName');
            window.dispatchEvent(new CustomEvent('auth:unauthorized', {
                detail: { message: error.response.data?.message }
            }));
        }

        error.userMessage = error.response.data?.message || 'An unexpected error occurred. Please try again.';
        return Promise.reject(error);
    }
);

export const authService = {
    register: async (data) => {
        const response = await api.post('/users/register', data);
        return response.data;
    },
    login: async (data) => {
        const response = await api.post('/users/login', data);
        return response.data;
    },
    adminLogin: async (data) => {
        const response = await api.post('/admin/login', data);
        return response.data;
    },
    getMe: async () => {
        const response = await api.get('/users/me');
        return response.data;
    },
    getAdminMe: async () => {
        const response = await api.get('/admin/me');
        return response.data;
    }
};

export const projectService = {
    getAllProjects: async () => {
        const response = await api.get('/projects');
        return response.data;
    }
};

export const messageService = {
    sendMessage: async (data) => {
        const response = await api.post('/messages', data);
        return response.data;
    }
};

export default api;
