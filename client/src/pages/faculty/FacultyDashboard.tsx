import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { FacultySubject, Classroom } from '../../types';

export default function FacultyDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/faculty')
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Faculty Dashboard</h1>
          <p className="text-slate-500 text-sm">
            {data?.faculty?.name} • {data?.faculty?.employee_id}
          </p>
        </div>
        <button
          onClick={() => navigate('/faculty/start-attendance')}
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-medium rounded-xl shadow-lg shadow-indigo-500/25 hover:shadow-xl transition-all duration-200 flex items-center gap-2"
        >
          <span className="text-lg">▶️</span>
          Start Attendance
        </button>
      </div>

      {/* Active Sessions */}
      {data?.activeSessions?.length > 0 && (
        <div className="bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-xl p-5">
          <h3 className="text-lg font-semibold text-red-800 mb-3 flex items-center gap-2">
            <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
            Active Attendance Sessions
          </h3>
          <div className="space-y-3">
            {data.activeSessions.map((session: any) => (
              <div
                key={session.id}
                onClick={() => navigate(`/faculty/live-attendance/${session.id}`)}
                className="bg-white rounded-lg p-4 border border-red-100 cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">{session.subject?.subject_name}</p>
                    <p className="text-sm text-slate-500">
                      {session.section?.section_name} • {session.classroom?.classroom_name} • Period {session.period}
                    </p>
                  </div>
                  <span className="px-3 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">LIVE</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assigned Subjects */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">Assigned Subjects</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data?.assignments?.map((a: FacultySubject) => (
            <div
              key={a.id}
              className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg border border-slate-100"
            >
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white text-sm font-bold">
                {a.subject?.subject_code?.slice(0, 2)}
              </div>
              <div>
                <p className="font-medium text-slate-700 text-sm">{a.subject?.subject_name}</p>
                <p className="text-xs text-slate-400">
                  {a.section?.section_name} • {a.subject?.subject_code}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Today's Sessions */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">Today's Sessions</h3>
        {data?.todaySessions?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Subject</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Section</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Classroom</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Time</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.todaySessions.map((s: any) => (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-3 font-medium text-slate-700">{s.subject?.subject_name}</td>
                    <td className="py-3 px-3 text-slate-500">{s.section?.section_name}</td>
                    <td className="py-3 px-3 text-slate-500">{s.classroom?.classroom_name}</td>
                    <td className="py-3 px-3 text-slate-500">{new Date(s.start_time).toLocaleTimeString()}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        s.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                        s.status === 'CLOSED' ? 'bg-slate-100 text-slate-600' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-400 text-center py-8">No sessions today</p>
        )}
      </div>
    </div>
  );
}
