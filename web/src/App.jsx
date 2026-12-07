import { useEffect } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import Layout from './components/Layout';
import { LoadingBlock, Empty } from './components/UI';

import Landing from './pages/Landing';
import Pricing from './pages/Pricing';
import { Divisions, DivisionDetail } from './pages/Divisions';
import { About, Contact, Help, Privacy, Terms } from './pages/CompanyPages';
import { Login, Register } from './pages/Auth';
import Profile, { TrackShare } from './pages/Profile';
import { Marketplace, ListingDetail, StorePage } from './pages/PublicMarketplace';
import { JobsPublic, JobDetail } from './pages/PublicJobs';

import Dashboard from './pages/Dashboard';
import {
  Customers, Products, Suppliers, Expenses, Employees, Payroll, Projects, Tasks,
  Appointments, Deliveries, Documents, Sales, Invoices, Quotations,
} from './pages/Business';
import Reports from './pages/Reports';
import AI from './pages/AI';
import Feed from './pages/Feed';
import Ads from './pages/Ads';
import Seller, { SellerOrders } from './pages/Seller';
import { Cart, MyOrders } from './pages/Orders';
import Billing from './pages/Billing';
import Settings from './pages/Settings';
import Verification from './pages/Verification';
import JobsApp from './pages/JobsApp';
import Tracking from './pages/Tracking';
import Support from './pages/Support';
import {
  AdminOverview, AdminUsers, AdminPayments, AdminMarketplace, AdminAds,
  AdminVerifications, AdminSupport, AdminIntegrations, AdminPlans, AdminAudit,
} from './pages/Admin';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="content"><LoadingBlock label="Loading your workspace…" /></div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <Layout />;
}

function RequireAdmin() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return (
      <div className="card">
        <Empty icon="lock" title="Administrator access only" text="Your account does not have platform administrator permissions." />
      </div>
    );
  }
  return <Outlet />;
}

function NotFound() {
  return (
    <div className="container section center">
      <h1>Page not found</h1>
      <p className="muted mt">That page does not exist. Use the links below to get back.</p>
      <div className="row mt" style={{ justifyContent: 'center' }}>
        <Link to="/" className="btn">Home</Link>
        <Link to="/app/dashboard" className="btn btn-primary">Dashboard</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/divisions" element={<Divisions />} />
        <Route path="/divisions/:code" element={<DivisionDetail />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/marketplace/:id" element={<ListingDetail />} />
        <Route path="/store/:slug" element={<StorePage />} />
        <Route path="/jobs" element={<JobsPublic />} />
        <Route path="/jobs/:id" element={<JobDetail />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/help" element={<Help />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/track/share/:token" element={<TrackShare />} />

        <Route path="/app" element={<RequireAuth />}>
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="customers" element={<Customers />} />
          <Route path="products" element={<Products />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="sales" element={<Sales />} />
          <Route path="invoices" element={<Invoices />} />
          <Route path="quotations" element={<Quotations />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="employees" element={<Employees />} />
          <Route path="payroll" element={<Payroll />} />
          <Route path="projects" element={<Projects />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="deliveries" element={<Deliveries />} />
          <Route path="documents" element={<Documents />} />
          <Route path="reports" element={<Reports />} />
          <Route path="ai" element={<AI />} />
          <Route path="feed" element={<Feed />} />
          <Route path="ads" element={<Ads />} />
          <Route path="marketplace" element={<Marketplace />} />
          <Route path="marketplace/cart" element={<Cart />} />
          <Route path="marketplace/orders" element={<MyOrders />} />
          <Route path="seller" element={<Seller />} />
          <Route path="seller/orders" element={<SellerOrders />} />
          <Route path="jobs" element={<JobsApp />} />
          <Route path="tracking" element={<Tracking />} />
          <Route path="verification" element={<Verification />} />
          <Route path="support" element={<Support />} />
          <Route path="billing" element={<Billing />} />
          <Route path="settings" element={<Settings />} />

          <Route path="admin" element={<RequireAdmin />}>
            <Route index element={<AdminOverview />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="marketplace" element={<AdminMarketplace />} />
            <Route path="ads" element={<AdminAds />} />
            <Route path="verifications" element={<AdminVerifications />} />
            <Route path="support" element={<AdminSupport />} />
            <Route path="integrations" element={<AdminIntegrations />} />
            <Route path="plans" element={<AdminPlans />} />
            <Route path="audit" element={<AdminAudit />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
