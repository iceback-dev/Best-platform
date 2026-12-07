import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PublicLayout from './components/PublicLayout';
import AppLayout from './components/AppLayout';
import { useAuth } from './lib/auth';
import { Spinner } from './lib/ui';

import Home from './pages/Home';
import Divisions from './pages/Divisions';
import Division from './pages/Division';
import Pricing from './pages/Pricing';
import Marketplace from './pages/Marketplace';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Register from './pages/Register';
import Legal from './pages/Legal';
import Help from './pages/Help';
import About from './pages/About';
import Jobs from './pages/Jobs';
import Academy from './pages/Academy';
import ProfilePublic from './pages/ProfilePublic';
import NotFound from './pages/NotFound';

import Dashboard from './pages/app/Dashboard';
import Customers from './pages/app/Customers';
import Products from './pages/app/Products';
import Invoices from './pages/app/Invoices';
import Reports from './pages/app/Reports';
import SmartAI from './pages/app/SmartAI';
import MyMarketplace from './pages/app/MyMarketplace';
import Billing from './pages/app/Billing';
import Settings from './pages/app/Settings';
import Security from './pages/app/Security';
import Admin from './pages/app/Admin';
import AppAcademy from './pages/app/AppAcademy';
import Profile from './pages/app/Profile';
import Social from './pages/app/Social';
import Verification from './pages/app/Verification';
import Advertising from './pages/app/Advertising';
import CreativeStudio from './pages/app/CreativeStudio';

const P = ({ children }) => <PublicLayout>{children}</PublicLayout>;

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div style={{ padding: '3rem' }}><Spinner label="Loading your workspace" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: '3rem' }}><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/app" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<P><Home /></P>} />
      <Route path="/divisions" element={<P><Divisions /></P>} />
      <Route path="/divisions/:slug" element={<P><Division /></P>} />
      <Route path="/pricing" element={<P><Pricing /></P>} />
      <Route path="/marketplace" element={<P><Marketplace /></P>} />
      <Route path="/contact" element={<P><Contact /></P>} />
      <Route path="/about" element={<P><About /></P>} />
      <Route path="/help" element={<P><Help /></P>} />
      <Route path="/jobs" element={<P><Jobs /></P>} />
      <Route path="/academy" element={<P><Academy /></P>} />
      <Route path="/privacy" element={<P><Legal kind="privacy" /></P>} />
      <Route path="/terms" element={<P><Legal kind="terms" /></P>} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/u/:username" element={<P><ProfilePublic /></P>} />

      <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="products" element={<Products />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="reports" element={<Reports />} />
        <Route path="ai" element={<SmartAI />} />
        <Route path="marketplace" element={<MyMarketplace />} />
        <Route path="academy" element={<AppAcademy />} />
        <Route path="social" element={<Social />} />
        <Route path="profile" element={<Profile />} />
        <Route path="verification" element={<Verification />} />
        <Route path="ads" element={<Advertising />} />
        <Route path="studio" element={<CreativeStudio />} />
        <Route path="billing" element={<Billing />} />
        <Route path="settings" element={<Settings />} />
        <Route path="security" element={<Security />} />
        <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
      </Route>

      <Route path="*" element={<P><NotFound /></P>} />
    </Routes>
  );
}
