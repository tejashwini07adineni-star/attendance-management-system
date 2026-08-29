import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

const navItems: Record<string, NavItem[]> = {
  ADMIN: [
    { label: 'Dashboard', path: '/admin', icon: '📊' },
    { label: 'Students', path: '/admin/students', icon: '🎓' },
    { label: 'Faculty', path: '/admin/faculty', icon: '👨‍🏫' },
    { label: 'Departments', path: '/admin/departments', icon: '🏛️' },
    { label: 'Subjects', path: '/admin/subjects', icon: '📚' },
    { label: 'Sections', path: '/admin/sections', icon: '📋' },
    { label: 'Classrooms', path: '/admin/classrooms', icon: '🏫' },
    { label: 'Attendance', path: '/admin/attendance', icon: '✅' },
    { label: 'Reports', path: '/admin/reports', icon: '📈' },
    { label: 'Corrections', path: '/admin/corrections', icon: '✏️' },
    { label: 'Audit Logs', path: '/admin/audit-logs', icon: '📝' },
    { label: 'Settings', path: '/admin/settings', icon: '⚙️' },
  ],
  HOD: [
    { label: 'Dashboard', path: '/hod', icon: '📊' },
    { label: 'Attendance', path: '/hod/attendance', icon: '✅' },
    { label: 'Reports', path: '/hod/reports', icon: '📈' },
    { label: 'Corrections', path: '/hod/corrections', icon: '✏️' },
    { label: 'Students', path: '/hod/students', icon: '🎓' },
  ],
  FACULTY: [
    { label: 'Dashboard', path: '/faculty', icon: '📊' },
    { label: 'Start Attendance', path: '/faculty/start-attendance', icon: '▶️' },
    { label: 'History', path: '/faculty/history', icon: '📜' },
    { label: 'Reports', path: '/faculty/reports', icon: '📈' },
  ],
  STUDENT: [
    { label: 'Dashboard', path: '/student', icon: '📊' },
    { label: 'Mark Attendance', path: '/student/mark-attendance', icon: '✅' },
    { label: 'History', path: '/student/history', icon: '📜' },
  ],
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  if (!user) return null;

  const items = navItems[user.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside
      className={`fixed left-0 top-0 h-full bg-slate-900 text-white transition-all duration-300 z-50 flex flex-col ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-sm font-bold">
              A
            </div>
            <span className="font-semibold text-sm">AttendEase</span>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors text-slate-400"
        >
          {collapsed ? '→' : '←'}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {items.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path !== `/${user.role.toLowerCase()}` &&
              location.pathname.startsWith(item.path));

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <span className="text-base flex-shrink-0">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User Info */}
      <div className="border-t border-slate-700 p-3">
        <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
            {(user.name || user.username)[0].toUpperCase()}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{user.name || user.username}</p>
              <p className="text-[10px] text-slate-400 uppercase">{user.role}</p>
            </div>
          )}
        </div>
        <button
          onClick={handleLogout}
          className={`mt-3 w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <span>🚪</span>
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
