import { useCallback, useEffect, useState } from 'react';
import { authService } from '../services/api';
import { AuthContext } from '../hooks/useAuth';

const clearStoredAuth = () => {
    localStorage.removeItem('userToken');
    localStorage.removeItem('adminToken');
    localStorage.removeItem('userName');
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(() =>
        Boolean(localStorage.getItem('adminToken') || localStorage.getItem('userToken'))
    );

    const fetchSessionAccount = useCallback(async () => {
        const adminToken = localStorage.getItem('adminToken');
        const userToken = localStorage.getItem('userToken');

        if (!adminToken && !userToken) {
            return null;
        }

        if (adminToken) {
            const adminData = await authService.getAdminMe();
            return {
                _id: adminData._id,
                name: adminData.name || 'Admin',
                email: adminData.email,
                role: 'admin',
                isAdmin: true,
                isBlocked: false
            };
        }

        const userData = await authService.getMe();
        if (userData.isBlocked) {
            clearStoredAuth();
            return null;
        }

        localStorage.setItem('userName', userData.name);
        return {
            _id: userData._id,
            name: userData.name,
            email: userData.email,
            role: userData.role || 'user',
            isAdmin: false,
            isBlocked: false
        };
    }, []);

    const validateSession = useCallback(async () => {
        const adminToken = localStorage.getItem('adminToken');
        const userToken = localStorage.getItem('userToken');
        if (!adminToken && !userToken) {
            setUser(null);
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const account = await fetchSessionAccount();
            setUser(account);
        } catch (err) {
            if (err.response && (err.response.status === 401 || err.response.status === 403)) {
                clearStoredAuth();
            }
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, [fetchSessionAccount]);

    useEffect(() => {
        const adminToken = localStorage.getItem('adminToken');
        const userToken = localStorage.getItem('userToken');
        if (!adminToken && !userToken) {
            return;
        }

        let cancelled = false;
        fetchSessionAccount()
            .then((account) => {
                if (!cancelled) setUser(account);
            })
            .catch((err) => {
                if (err.response && (err.response.status === 401 || err.response.status === 403)) {
                    clearStoredAuth();
                }
                if (!cancelled) setUser(null);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [fetchSessionAccount]);

    useEffect(() => {
        const handleUnauthorized = () => {
            clearStoredAuth();
            setUser(null);
            setLoading(false);
        };

        window.addEventListener('auth:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
    }, []);

    const login = useCallback(async ({ email, password }) => {
        const data = await authService.login({ email, password });
        clearStoredAuth();

        if (data.isAdmin || data.role === 'admin') {
            localStorage.setItem('adminToken', data.token);
            const adminUser = {
                _id: data._id,
                name: data.name || 'Admin',
                email: data.email,
                role: 'admin',
                isAdmin: true,
                isBlocked: false
            };
            setUser(adminUser);
            return { ...data, user: adminUser };
        }

        localStorage.setItem('userToken', data.token);
        localStorage.setItem('userName', data.name);
        const normalUser = {
            _id: data._id,
            name: data.name,
            email: data.email,
            role: data.role || 'user',
            isAdmin: false,
            isBlocked: false
        };
        setUser(normalUser);
        return { ...data, user: normalUser };
    }, []);

    const adminLogin = useCallback(async ({ email, password }) => {
        const data = await authService.adminLogin({ email, password });
        clearStoredAuth();
        localStorage.setItem('adminToken', data.token);
        const adminUser = {
            _id: data._id,
            name: data.name || 'Admin',
            email: data.email,
            role: 'admin',
            isAdmin: true,
            isBlocked: false
        };
        setUser(adminUser);
        return { ...data, user: adminUser };
    }, []);

    const register = useCallback(async (formData) => {
        return await authService.register(formData);
    }, []);

    const logout = useCallback(() => {
        clearStoredAuth();
        setUser(null);
    }, []);

    const value = {
        user,
        isAuthenticated: Boolean(user),
        isAdmin: Boolean(user?.isAdmin || user?.role === 'admin'),
        loading,
        login,
        adminLogin,
        register,
        logout,
        validateSession
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
