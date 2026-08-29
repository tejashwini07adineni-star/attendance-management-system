import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

export default function HodDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/hod')
      .then(setData)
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
    { label: 'Department Students', value: data?.totalStudents || 0, icon: '🎓', color: 'from-blue-500 to-blue-600' },
    { label: 'Department Faculty', value: data?.totalFaculty || 0, icon: '👨‍🏫', color: 'from-emerald-500 to-emerald-600' },
    { label: 'Sections', value: data?.totalSections || 0, icon: '📋', color: 'from-purple-500 to-purple-600' },
    { label: 'Subjects', value: data?.totalSubjects || 0, icon: '📚', color: 'from-amber-500 to-amber-600' },
    { label: 'Pending Corrections', value: data?.pendingCorrections || 0, icon: '✏️', color: 'from-red-500 to-red-600' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">HOD Dashboard</h1>
        <p className="text-slate-500 text-sm">Department overview and management</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div key={card.label} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-lg transition-shadow">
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
    </div>
  );
}
