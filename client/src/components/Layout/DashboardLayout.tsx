import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../../contexts/AuthContext';

export default function DashboardLayout() {
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-64 min-h-screen transition-all duration-300">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-40">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                {user.role === 'ADMIN' && 'Admin Panel'}
                {user.role === 'HOD' && 'HOD Dashboard'}
                {user.role === 'FACULTY' && 'Faculty Portal'}
                {user.role === 'STUDENT' && 'Student Portal'}
              </h2>
              <p className="text-xs text-slate-500">
                Welcome back, {user.name || user.username}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs font-medium text-slate-700">{user.name || user.username}</p>
                <p className="text-[10px] text-slate-400">
                  {user.rollNumber || user.employeeId || user.role}
                </p>
              </div>
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                {(user.name || user.username)[0].toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
