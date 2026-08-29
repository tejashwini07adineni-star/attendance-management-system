import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api, createWebSocket } from '../../services/api';
import { AttendanceSession, AttendanceRecord, SessionStats } from '../../types';

export default function LiveAttendancePage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [otp, setOtp] = useState<string>(location.state?.otp || '');
  const [session, setSession] = useState<AttendanceSession | null>(location.state?.session || null);
  const [stats, setStats] = useState<SessionStats | null>(null);
  const [otpExpiry, setOtpExpiry] = useState(60);
  const [loading, setLoading] = useState(!location.state?.otp);
  const [closing, setClosing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch session data
  const fetchSession = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.get<{ session: AttendanceSession; stats: SessionStats }>(
        `/attendance/sessions/${id}`
      );
      setSession(data.session);
      setStats(data.stats);

      // Calculate remaining OTP time
      if (data.session.otp_expires_at) {
        const remaining = Math.max(0,
          Math.floor((new Date(data.session.otp_expires_at).getTime() - Date.now()) / 1000)
        );
        setOtpExpiry(remaining);
      }
    } catch (err) {
      console.error('Failed to fetch session:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchSession();

    // Refresh data every 5 seconds
    const interval = setInterval(fetchSession, 5000);
    return () => clearInterval(interval);
  }, [fetchSession]);

  // OTP countdown timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setOtpExpiry((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // WebSocket for real-time updates
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !id) return;

    try {
      const ws = createWebSocket(token);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'subscribe_session', sessionId: id }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'student_marked') {
            fetchSession();
          }
        } catch {}
      };

      return () => {
        ws.close();
      };
    } catch {}
  }, [id, fetchSession]);

  const handleRegenerateOTP = async () => {
    if (!id) return;
    setRegenerating(true);
    try {
      const result = await api.post<{ otp: string; expiresAt: string }>(
        `/attendance/sessions/${id}/otp`
      );
      setOtp(result.otp);
      const remaining = Math.max(0,
        Math.floor((new Date(result.expiresAt).getTime() - Date.now()) / 1000)
      );
      setOtpExpiry(remaining);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setRegenerating(false);
    }
  };

  const handleCloseSession = async () => {
    if (!id) return;
    if (!confirm('Are you sure you want to close this attendance session?')) return;
    setClosing(true);
    try {
      await api.put(`/attendance/sessions/${id}/close`);
      navigate('/faculty', { replace: true });
    } catch (err: any) {
      alert(err.message);
      setClosing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!session || session.status !== 'ACTIVE') {
    return (
      <div className="text-center py-12">
        <p className="text-lg text-slate-500">This session has ended.</p>
        <button
          onClick={() => navigate('/faculty')}
          className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-lg"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const presentCount = (stats?.presentCount || 0);
  const totalStudents = stats?.totalStudents || 0;
  const percentage = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header with LIVE indicator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 px-3 py-1.5 bg-red-100 text-red-700 rounded-full text-sm font-medium">
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
            LIVE ATTENDANCE
          </span>
        </div>
        <button
          onClick={handleCloseSession}
          disabled={closing}
          className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
        >
          {closing ? 'Closing...' : '⬛ Close Session'}
        </button>
      </div>

      {/* Session Info Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-400 mb-1">Subject</p>
          <p className="text-sm font-semibold text-slate-800">{session.subject?.subject_name}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-400 mb-1">Section</p>
          <p className="text-sm font-semibold text-slate-800">{session.section?.section_name}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-400 mb-1">Classroom</p>
          <p className="text-sm font-semibold text-slate-800">{session.classroom?.classroom_name}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-400 mb-1">Period</p>
          <p className="text-sm font-semibold text-slate-800">Period {session.period}</p>
        </div>
      </div>

      {/* Verification Methods */}
      <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-700 rounded-2xl p-8 text-white shadow-xl shadow-indigo-500/25">
        <div className="flex flex-col md:flex-row items-center justify-around gap-8 text-center">
          
          {/* OTP Section */}
          <div className="flex-1">
            <p className="text-sm text-indigo-200 mb-2 uppercase tracking-wider">One-Time Password</p>
            {otp ? (
              <div className="text-6xl md:text-7xl font-mono font-bold tracking-[0.3em] mb-4 animate-pulse">
                {otp}
              </div>
            ) : (
              <div className="text-4xl mb-4 text-indigo-200">
                ●●●●●●
              </div>
            )}
            <div className="flex items-center justify-center gap-4 mb-4">
              <div className={`text-sm ${otpExpiry <= 10 ? 'text-red-300' : 'text-indigo-200'}`}>
                Expires in: <span className="font-bold text-lg">{otpExpiry}s</span>
              </div>
              {otpExpiry <= 0 && (
                <span className="text-red-300 text-sm font-medium">EXPIRED</span>
              )}
            </div>
            <button
              onClick={handleRegenerateOTP}
              disabled={regenerating}
              className="px-6 py-2.5 bg-white/20 backdrop-blur-sm text-white rounded-xl text-sm font-medium hover:bg-white/30 transition-all disabled:opacity-50"
            >
              {regenerating ? 'Generating...' : '🔄 Generate New OTP'}
            </button>
          </div>

          {/* QR Code Section */}
          {session.qr_token && (
            <div className="flex-1 flex flex-col items-center justify-center border-t md:border-t-0 md:border-l border-white/20 pt-8 md:pt-0 md:pl-8">
               <p className="text-sm text-indigo-200 mb-4 uppercase tracking-wider">Scan to Mark Attendance</p>
               <div className="bg-white p-4 rounded-xl">
                 <QRCodeSVG 
                   value={`${window.location.origin}/student/mark-attendance?session=${session.id}&qrToken=${session.qr_token}`}
                   size={180}
                 />
               </div>
               <p className="text-xs text-indigo-200 mt-4">Students can scan this code with their phone camera to mark attendance.</p>
            </div>
          )}
          
        </div>
      </div>

      {/* Attendance Progress */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-800">Attendance Progress</h3>
          <div className="text-right">
            <p className="text-3xl font-bold text-slate-800">{presentCount} <span className="text-lg text-slate-400 font-normal">/ {totalStudents}</span></p>
            <p className="text-sm text-slate-500">{percentage}% present</p>
          </div>
        </div>
        <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
            style={{ width: `${percentage}%` }}
          ></div>
        </div>
        <div className="flex gap-4 mt-3">
          <span className="text-xs text-emerald-600 font-medium">✅ Present: {stats?.presentCount || 0}</span>
          <span className="text-xs text-amber-600 font-medium">⏰ Late: {stats?.lateCount || 0}</span>
          <span className="text-xs text-red-600 font-medium">❌ Rejected: {stats?.rejectedCount || 0}</span>
        </div>
      </div>

      {/* Live Student List */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">Student Records</h3>
        {stats?.records && stats.records.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Student</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Roll No</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Status</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Time</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Location</th>
                  <th className="text-left py-3 px-3 text-slate-500 font-medium">Distance</th>
                </tr>
              </thead>
              <tbody>
                {stats.records.map((record: AttendanceRecord) => (
                  <tr key={record.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-3 font-medium text-slate-700">
                      {record.student?.name || 'Unknown'}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {record.student?.student_roll_number || '-'}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        record.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' :
                        record.status === 'LATE' ? 'bg-amber-100 text-amber-700' :
                        record.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {record.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {new Date(record.marked_at).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-xs font-medium ${
                        record.verification_status === 'VERIFIED' ? 'text-emerald-600' : 'text-red-600'
                      }`}>
                        {record.verification_status === 'VERIFIED' ? '✅ Verified' :
                         record.verification_status === 'OUTSIDE_GEOFENCE' ? '❌ Outside' :
                         record.verification_status || '-'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {record.distance_from_classroom ? `${record.distance_from_classroom}m` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-4xl mb-2">👥</p>
            <p className="text-sm text-slate-400">Waiting for students to mark attendance...</p>
          </div>
        )}
      </div>
    </div>
  );
}
