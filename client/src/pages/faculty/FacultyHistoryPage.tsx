import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

export default function FacultyHistoryPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Modal
  const [selectedSession, setSelectedSession] = useState<any | null>(null);
  const [sessionStats, setSessionStats] = useState<any | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      // Get dashboard or active session list
      const res = await api.get<any>('/dashboard/faculty');
      const allSessions = [
        ...(res?.activeSessions || []),
        ...(res?.pastSessions || []),
      ];
      setSessions(allSessions);
    } catch (err: any) {
      setError(err.message || 'Failed to load history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const openSessionDetail = async (session: any) => {
    setSelectedSession(session);
    setModalLoading(true);
    try {
      const stats = await api.get<any>(`/attendance/session/${session.id}/stats`);
      setSessionStats(stats);
    } catch (err: any) {
      alert(err.message || 'Failed to load session details.');
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Session History</h1>
          <p className="text-slate-500 text-sm">Review previous lectures and student attendance</p>
        </div>
        <button
          onClick={loadHistory}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-200">{error}</div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Subject</th>
                  <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Section</th>
                  <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Classroom</th>
                  <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Date & Time</th>
                  <th className="text-center py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Status</th>
                  <th className="text-right py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {s.subject?.subject_name} ({s.subject?.subject_code})
                    </td>
                    <td className="py-3 px-4 text-slate-600">{s.section?.section_name} (Yr {s.section?.year})</td>
                    <td className="py-3 px-4 text-slate-600">{s.classroom?.classroom_name}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {new Date(s.start_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        s.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' :
                        s.status === 'CLOSED' ? 'bg-slate-100 text-slate-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => openSessionDetail(s)}
                        className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition-colors"
                      >
                        View Roster
                      </button>
                    </td>
                  </tr>
                ))}

                {sessions.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-400">
                      No attendance sessions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {selectedSession && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedSession.subject?.subject_name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedSession.section?.section_name} • {selectedSession.classroom?.classroom_name} • {new Date(selectedSession.start_time).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setSelectedSession(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>

            {modalLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              </div>
            ) : sessionStats ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-indigo-50 p-3 rounded-lg text-center">
                    <p className="text-xs text-indigo-600 font-semibold uppercase">Total</p>
                    <p className="text-xl font-bold text-indigo-900">{sessionStats.totalStudents}</p>
                  </div>
                  <div className="bg-emerald-50 p-3 rounded-lg text-center">
                    <p className="text-xs text-emerald-600 font-semibold uppercase">Present</p>
                    <p className="text-xl font-bold text-emerald-900">{sessionStats.presentCount}</p>
                  </div>
                  <div className="bg-red-50 p-3 rounded-lg text-center">
                    <p className="text-xs text-red-600 font-semibold uppercase">Absent</p>
                    <p className="text-xl font-bold text-red-900">{sessionStats.absentCount}</p>
                  </div>
                </div>

                <div className="border rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 sticky top-0 border-b">
                      <tr>
                        <th className="py-2.5 px-3 text-left font-semibold text-slate-600">Roll No</th>
                        <th className="py-2.5 px-3 text-left font-semibold text-slate-600">Name</th>
                        <th className="py-2.5 px-3 text-center font-semibold text-slate-600">Status</th>
                        <th className="py-2.5 px-3 text-right font-semibold text-slate-600">Marked At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sessionStats.students?.map((st: any) => (
                        <tr key={st.studentId} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-medium text-slate-800">{st.rollNumber}</td>
                          <td className="py-2 px-3 font-medium text-slate-900">{st.name}</td>
                          <td className="py-2 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              st.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {st.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-slate-500">
                            {st.markedAt ? new Date(st.markedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
