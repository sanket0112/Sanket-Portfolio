import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const Navbar = () => {
    const { user, isAuthenticated, isAdmin, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login', { replace: true });
    };

    return (
        <nav className="navbar">
            <div className="nav-brand">
                <span className="text-mono">&lt;</span>
                <span className="text-gradient">Patel Sanket</span>
                <span className="text-mono"> /&gt;</span>
            </div>
            <ul className="nav-links">
                <li><NavLink to="/" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Home</NavLink></li>
                <li><NavLink to="/projects" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Projects</NavLink></li>
                <li><NavLink to="/contact" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Contact</NavLink></li>

                {isAuthenticated ? (
                    <>
                        {isAdmin && (
                            <li><NavLink to="/admin/dashboard" className={({ isActive }) => isActive ? 'nav-link active text-mono' : 'nav-link text-mono'} style={{ color: 'var(--accent-purple)' }}>Dashboard</NavLink></li>
                        )}
                        <li><span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginRight: '1rem' }}>Hi, {user?.name || 'User'}</span></li>
                        <li><button onClick={handleLogout} className="btn" style={{ padding: '0.4rem 1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' }}>Logout</button></li>
                    </>
                ) : (
                    <>
                        <li><NavLink to="/login" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} style={{ color: 'var(--accent-cyan)' }}>Login</NavLink></li>
                        <li><NavLink to="/signup" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} style={{ color: 'var(--accent-blue)' }}>Sign Up</NavLink></li>
                    </>
                )}
            </ul>
        </nav>
    );
};

export default Navbar;
