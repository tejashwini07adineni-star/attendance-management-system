import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

interface DashboardStats {
  totalStudents: number;
  totalFaculty: number;
  totalDepartments: number;
  activeSessions: number;
  todaySessions: number;
  todayRecords: number;
  recentLogs: any[];
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<DashboardStats>('/dashboard/admin')
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const cards = [
    { label: 'Total Students', value: stats?.totalStudents || 0, icon: '🎓', color: 'from-blue-500 to-blue-600' },
    { label: 'Total Faculty', value: stats?.totalFaculty || 0, icon: '👨‍🏫', color: 'from-emerald-500 to-emerald-600' },
    { label: 'Departments', value: stats?.totalDepartments || 0, icon: '🏛️', color: 'from-purple-500 to-purple-600' },
    { label: 'Active Sessions', value: stats?.activeSessions || 0, icon: '🔴', color: 'from-red-500 to-red-600' },
    { label: "Today's Sessions", value: stats?.todaySessions || 0, icon: '📋', color: 'from-amber-500 to-amber-600' },
    { label: "Today's Attendance", value: stats?.todayRecords || 0, icon: '✅', color: 'from-teal-500 to-teal-600' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Admin Dashboard</h1>
        <p className="text-slate-500 text-sm">Overview of the entire system</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{card.label}</p>
                <p className="text-3xl font-bold text-slate-800 mt-1">{card.value}</p>
              </div>
              <div className={`w-12 h-12 bg-gradient-to-br ${card.color} rounded-xl flex items-center justify-center text-xl shadow-lg`}>
                {card.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">Recent Activity</h3>
        <div className="space-y-3">
          {stats?.recentLogs?.map((log: any) => (
            <div key={log.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <div className={`w-2 h-2 rounded-full ${
                log.action.includes('CREATED') ? 'bg-emerald-500' :
                log.action.includes('REJECTED') ? 'bg-red-500' :
                log.action.includes('LOGIN') ? 'bg-blue-500' :
                'bg-amber-500'
              }`}></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-700 font-medium">{log.action.replace(/_/g, ' ')}</p>
                <p className="text-xs text-slate-400">
                  {log.user?.username || 'System'} • {new Date(log.created_at).toLocaleString()}
                </p>
              </div>
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">{log.entity_type}</span>
            </div>
          ))}
          {(!stats?.recentLogs || stats.recentLogs.length === 0) && (
            <p className="text-sm text-slate-400 text-center py-4">No recent activity</p>
          )}
        </div>
      </div>
    </div>
  );
}
