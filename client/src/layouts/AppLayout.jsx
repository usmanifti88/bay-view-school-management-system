import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, BookOpenCheck, BriefcaseBusiness, ChartNoAxesCombined, CircleDollarSign,
  ClipboardList, GraduationCap, LayoutDashboard, LogOut, Menu, School, Users, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const navigation = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: '*' },
  { path: '/admissions', label: 'Admissions', icon: ClipboardList, roles: ['admissions_officer', 'administrator', 'management'] },
  { path: '/students', label: 'Students', icon: GraduationCap, roles: ['administrator', 'admissions_officer', 'teacher', 'accounts_officer', 'management'] },
  { path: '/teachers', label: 'Teachers & staff', icon: BriefcaseBusiness, roles: ['administrator', 'hr_officer', 'management', 'teacher'] },
  { path: '/assignments', label: 'Classes & subjects', icon: BookOpenCheck, roles: ['administrator', 'management', 'teacher'] },
  { path: '/assessments', label: 'Assessments', icon: Activity, roles: ['teacher', 'parent', 'administrator', 'management'] },
  { path: '/attendance', label: 'Attendance & payroll', icon: Users, roles: ['administrator', 'hr_officer', 'management', 'teacher'] },
  { path: '/finance', label: 'Fees & finance', icon: CircleDollarSign, roles: ['accounts_officer', 'administrator', 'management', 'parent'] },
  { path: '/reports', label: 'Reports', icon: ChartNoAxesCombined, roles: ['admissions_officer', 'administrator', 'hr_officer', 'accounts_officer', 'management'] },
  { path: '/children', label: 'My children', icon: School, roles: ['parent'] }
];

const roleNames = {
  admissions_officer: 'Admissions Officer',
  administrator: 'Administrator',
  teacher: 'Teacher',
  hr_officer: 'HR Officer',
  accounts_officer: 'Accounts Officer',
  management: 'Principal / Management',
  parent: 'Parent'
};

const titles = Object.fromEntries(navigation.map(({ path, label }) => [path, label]));

export default function AppLayout() {
  const { user, logout } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const links = navigation.filter((item) => (
    item.roles === '*' || item.roles.includes(user?.role)
  ));

  async function handleLogout() {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      notify(error.response?.data?.message || 'Could not sign out. Please try again.', 'error');
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><School size={23} strokeWidth={2.2} /></div>
          <div className="brand-copy">
            <strong>Bay View</strong>
            <span>School Management</span>
          </div>
          <button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={19} />
          </button>
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {links.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="school-chip"><span className="online-dot" /> Bay View High School</div>
          <div className="sidebar-user">
            <div className="avatar">{user?.email?.slice(0, 1).toUpperCase()}</div>
            <div className="sidebar-user-copy">
              <strong>{roleNames[user?.role] ?? 'School user'}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" className="icon-button logout-button" onClick={handleLogout} aria-label="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            <span>Workspace</span><b>/</b><strong>{titles[location.pathname] ?? 'Dashboard'}</strong>
          </div>
          <div className="topbar-right">
            <span className="today-date">
              {new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}
            </span>
            <div className="avatar avatar-small">{user?.email?.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}
