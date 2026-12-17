import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import api from './services/api';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ParticleBackground from './components/ParticleBackground';
import ChatBot from './components/ChatBot';
import Home from './pages/Home';
import Projects from './pages/Projects';
import Contact from './pages/Contact';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import Login from './pages/Login';
import Signup from './pages/Signup';
import './styles/auth.css';

const AuthLoadingScreen = () => (
  <div className="auth-page-wrapper" style={{ alignItems: 'center' }}>
    <div style={{ textAlign: 'center', color: 'var(--text-secondary, #94a3b8)' }}>
      <span className="auth-spinner" style={{ width: '32px', height: '32px', borderColor: 'rgba(56,189,248,0.2)', borderTopColor: 'var(--accent-cyan, #00E5FF)' }} />
      <p style={{ marginTop: '0.75rem', fontSize: '0.9rem' }}>Verifying session...</p>
    </div>
  </div>
);

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
};

const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const GuestOnlyRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) return <AuthLoadingScreen />;
  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/admin/dashboard' : '/'} replace />;
  }
  return children;
};

function App() {
  useEffect(() => {
    const trackVisit = async () => {
      try {
        const isNewVisitor = !localStorage.getItem('visited_before');
        await api.post('/analytics/track', { isNewVisitor });
        if (isNewVisitor) {
          localStorage.setItem('visited_before', 'true');
        }
      } catch (error) {
        console.error('Analytics tracking failed', error);
      }
    };
    trackVisit();
  }, []);

  return (
    <AuthProvider>
      <Router>
        <Toaster
          position="top-right"
          reverseOrder={false}
          toastOptions={{
            duration: 4000,
            style: {
              background: '#0f1729',
              color: '#e2e8f0',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: '10px',
              fontSize: '0.9rem',
            },
            success: {
              iconTheme: { primary: '#22c55e', secondary: '#0f1729' },
            },
            error: {
              iconTheme: { primary: '#ef4444', secondary: '#0f1729' },
            },
          }}
        />
        <ParticleBackground />
        <div className="app-container">
          <Navbar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
              <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
              <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
              <Route path="/admin" element={<AdminLogin />} />
              <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
              <Route path="/login" element={<GuestOnlyRoute><Login /></GuestOnlyRoute>} />
              <Route path="/signup" element={<GuestOnlyRoute><Signup /></GuestOnlyRoute>} />
            </Routes>
          </main>
          <Footer />
          <ChatBot />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
