import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

export default function StudentHistoryPage() {
  const [data, setData] = useState<any>(null);
  const [corrections, setCorrections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Correction Modal State
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [reason, setReason] = useState('');
  const [requestedStatus, setRequestedStatus] = useState('PRESENT');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadStudentData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, corrRes] = await Promise.all([
        api.get<any>('/dashboard/student').catch(() => null),
        api.get<any[]>('/corrections/my-requests').catch(() => []),
      ]);
      setData(dashRes);
      setCorrections(Array.isArray(corrRes) ? corrRes : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load attendance history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudentData();
  }, []);

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await api.post('/corrections', {
        sessionId: selectedRecord.session_id,
        reason,
        requestedStatus,
      });
      alert('Correction request submitted successfully.');
      setShowCorrectionModal(false);
      setSelectedRecord(null);
      setReason('');
      loadStudentData();
    } catch (err: any) {
      setFormError(err.message || 'Failed to submit correction request.');
    } finally {
      setSubmitting(false);
    }
  };

  const logs = data?.recentLogs || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Attendance History</h1>
          <p className="text-slate-500 text-sm">Review marked lectures, verification status, and correction requests</p>
        </div>
        <button
          onClick={loadStudentData}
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
        <div className="space-y-6">
          {/* RECENT ATTENDANCE RECORDS */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-base">Recorded Classes</h3>
              <span className="text-xs text-slate-500">{logs.length} records</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Subject</th>
                    <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Date & Time</th>
                    <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Verification Method</th>
                    <th className="text-center py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Status</th>
                    <th className="text-right py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((record: any) => (
                    <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{record.session?.subject?.subject_name || 'Subject'}</p>
                        <p className="text-xs text-slate-500">{record.session?.subject?.subject_code} • {record.session?.classroom?.classroom_name}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {new Date(record.marked_at || record.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded">
                          {record.verification_status || 'STANDARD'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          record.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' :
                          record.status === 'ABSENT' ? 'bg-red-100 text-red-700' :
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {record.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {record.status !== 'PRESENT' && (
                          <button
                            onClick={() => {
                              setSelectedRecord(record);
                              setShowCorrectionModal(true);
                            }}
                            className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition-colors"
                          >
                            Dispute / Correct
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}

                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-slate-400">
                        No attendance history available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* MY CORRECTION REQUESTS */}
          {corrections.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h3 className="font-bold text-slate-800 text-base">My Submitted Correction Requests</h3>
              <div className="space-y-3">
                {corrections.map((c) => (
                  <div key={c.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {c.session?.subject?.subject_name} • Requested: <span className="text-indigo-600">{c.requested_status}</span>
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">Reason: "{c.reason}"</p>
                      <p className="text-[11px] text-slate-400 mt-1">Submitted on {new Date(c.created_at).toLocaleDateString()}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      c.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
                      c.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                      'bg-amber-100 text-amber-700'
                    }`}>
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CORRECTION MODAL */}
      {showCorrectionModal && selectedRecord && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Request Attendance Correction</h3>
              <button
                onClick={() => setShowCorrectionModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {formError}
              </div>
            )}

            <form onSubmit={handleCorrectionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Classroom Session</label>
                <div className="p-3 bg-slate-50 border rounded-lg text-xs text-slate-700 space-y-1">
                  <p className="font-semibold">{selectedRecord.session?.subject?.subject_name}</p>
                  <p className="text-slate-500">{new Date(selectedRecord.marked_at || selectedRecord.created_at).toLocaleString()}</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Requested Status</label>
                <select
                  value={requestedStatus}
                  onChange={(e) => setRequestedStatus(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
                >
                  <option value="PRESENT">PRESENT</option>
                  <option value="EXCUSED">EXCUSED (Medical / Authorized Leave)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Justification</label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why your attendance should be corrected (e.g., GPS glitch, medical note submitted)..."
                  className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowCorrectionModal(false)}
                  className="px-4 py-2 text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 font-medium text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-xs disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
