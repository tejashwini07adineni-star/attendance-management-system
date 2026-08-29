import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';

export default function AdminAttendancePage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const loadSessions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any[]>('/attendance/active');
      setSessions(Array.isArray(res) ? res : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load attendance sessions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const filteredSessions = sessions.filter((s) => {
    if (statusFilter === 'ALL') return true;
    return s.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Attendance Monitoring</h1>
          <p className="text-slate-500 text-sm">Real-time and active classroom sessions</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="CLOSED">Closed</option>
            <option value="EXPIRED">Expired</option>
          </select>
          <button
            onClick={loadSessions}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center h-64 space-y-4">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          <p className="text-slate-500 font-medium">Loading sessions...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-center">
          <p className="text-red-600 font-semibold mb-2">{error}</p>
          <button onClick={loadSessions} className="px-4 py-1.5 bg-red-600 text-white text-sm rounded-lg">Retry</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSessions.map((session) => (
            <div key={session.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 hover:border-indigo-200 transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase text-indigo-600 tracking-wider">
                    {session.subject?.subject_code || 'SESSION'}
                  </span>
                  <h3 className="text-base font-bold text-slate-800 line-clamp-1">{session.subject?.subject_name}</h3>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${session.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700 animate-pulse' :
                  session.status === 'CLOSED' ? 'bg-slate-100 text-slate-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                  {session.status}
                </span>
              </div>

              <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 p-3 rounded-lg">
                <div className="flex justify-between">
                  <span className="text-slate-400">Faculty:</span>
                  <span className="font-medium text-slate-800">{session.faculty?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Section:</span>
                  <span className="font-medium text-slate-800">{session.section?.section_name} (Yr {session.section?.year})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Classroom:</span>
                  <span className="font-medium text-slate-800">{session.classroom?.classroom_name} ({session.classroom?.building})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Started:</span>
                  <span className="font-medium text-slate-800">{new Date(session.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>

              <div className="pt-2 border-t flex justify-end">
                <Link
                  to={`/faculty/live-attendance/${session.id}`}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                >
                  View Live Roster →
                </Link>
              </div>
            </div>
          ))}

          {filteredSessions.length === 0 && (
            <div className="col-span-full py-16 text-center bg-white rounded-xl border border-slate-200">
              <p className="text-slate-400 font-medium">No active or recorded sessions found.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
