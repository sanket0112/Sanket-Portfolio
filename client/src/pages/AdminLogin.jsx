import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useAuth } from '../hooks/useAuth';
import toast from 'react-hot-toast';

const AdminLogin = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();
    const { adminLogin, isAdmin } = useAuth();

    useEffect(() => {
        if (isAdmin) {
            navigate('/admin/dashboard', { replace: true });
        }
    }, [isAdmin, navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();
        if (loading) return;

        if (!email.trim() || !password) {
            setError('Email and password are required.');
            return;
        }

        setError('');
        setLoading(true);
        try {
            await adminLogin({ email: email.trim(), password });
            toast.success('Welcome back, Admin!');
            navigate('/admin/dashboard', { replace: true });
        } catch (err) {
            const msg = err.userMessage || err.response?.data?.message || 'Login failed';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ maxWidth: '400px', margin: '5rem auto' }} className="glass-panel">
            <h2 style={{ textAlign: 'center', marginBottom: '2rem' }}>Admin Access</h2>
            {error && <p role="alert" style={{ color: '#ef4444', marginBottom: '1rem', textAlign: 'center' }}>{error}</p>}
            <form onSubmit={handleLogin} noValidate>
                <div className="form-group">
                    <label htmlFor="admin-email" className="form-label">Email</label>
                    <input
                        id="admin-email"
                        type="email"
                        className="form-control"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="admin-password" className="form-label">Password</label>
                    <div className="auth-input-wrapper">
                        <input
                            id="admin-password"
                            type={showPassword ? 'text' : 'password'}
                            className="form-control"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            autoComplete="current-password"
                        />
                        <button
                            type="button"
                            className="auth-eye-btn"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label="Toggle password visibility"
                        >
                            {showPassword ? <FaEyeSlash /> : <FaEye />}
                        </button>
                    </div>
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
                    {loading ? 'Logging in...' : 'Login'}
                </button>
            </form>
        </div>
    );
};

export default AdminLogin;
