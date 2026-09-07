import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { api } from '../../services/api';
import { AttendanceSession, MarkAttendanceResult } from '../../types';

export default function MarkAttendancePage() {
  const [searchParams] = useSearchParams();
  const urlSessionId = searchParams.get('session');
  const urlQrToken = searchParams.get('qrToken');

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<AttendanceSession | null>(null);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [qrToken, setQrToken] = useState<string>(urlQrToken || '');
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<MarkAttendanceResult | null>(null);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied' | 'error'>('idle');
  const [location, setLocation] = useState<{ lat: number; lon: number; accuracy: number } | null>(null);
  const [error, setError] = useState('');
  const [studentInfo, setStudentInfo] = useState<{
    name: string;
    username: string;
    rollNumber: string;
    sectionName: string;
    departmentName?: string;
  } | null>(null);
  const [crossSectionError, setCrossSectionError] = useState<string | null>(null);

  // Load student profile information
  useEffect(() => {
    api.get<any>('/dashboard/student')
      .then((data) => {
        if (data?.student) {
          const storedUser = localStorage.getItem('user');
          const fallbackUsername = storedUser ? JSON.parse(storedUser).username : '';
          setStudentInfo({
            name: data.student.name,
            username: data.student.user?.username || fallbackUsername,
            rollNumber: data.student.student_roll_number,
            sectionName: data.student.section?.section_name || 'Unassigned',
            departmentName: data.student.department?.code || data.student.department?.name,
          });
        }
      })
      .catch((err) => console.error('Failed to load student info:', err));
  }, []);

  // Fetch active sessions
  const fetchActiveSessions = useCallback(async (isInitial = false) => {
    try {
      const data = await api.get<AttendanceSession[]>('/attendance/active');
      const availableSessions = data.filter(s => !s.alreadyMarked);
      setSessions(availableSessions);

      setSelectedSession((prevSelected) => {
        // Auto-select session from URL if present
        if (urlSessionId) {
          const matched = availableSessions.find(s => s.id === urlSessionId);
          if (matched) return matched;
        }

        // If a session was already selected, update it to latest data or deselect if no longer active/valid
        if (prevSelected) {
          const stillActive = availableSessions.find(s => s.id === prevSelected.id);
          if (stillActive) return stillActive;
          return null;
        }

        // Auto-select if there is only 1 active session available
        if (availableSessions.length === 1) {
          return availableSessions[0];
        }

        return null;
      });
    } catch (err) {
      console.error('Failed to fetch active sessions:', err);
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [urlSessionId]);

  // Initial load, periodic polling, and window focus/visibility reload
  useEffect(() => {
    fetchActiveSessions(true);

    // Lightweight polling every 3 seconds to keep sessions fresh and discard expired sessions
    const interval = setInterval(() => {
      fetchActiveSessions(false);
    }, 3000);

    // Refresh immediately when tab becomes visible or focused
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchActiveSessions(false);
      }
    };
    const handleFocus = () => {
      fetchActiveSessions(false);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchActiveSessions]);

  // Check cross-section session if provided in URL parameter
  useEffect(() => {
    if (urlSessionId && !loading && studentInfo) {
      const found = sessions.find((s) => s.id === urlSessionId);
      if (!found) {
        api.get<{ session: AttendanceSession }>(`/attendance/sessions/${urlSessionId}`)
          .then((res) => {
            const s = res.session;
            if (s) {
              const sessionSec = s.section?.section_name || 'another section';
              const studentSec = studentInfo.sectionName;
              if (sessionSec !== studentSec) {
                setCrossSectionError(
                  `Section mismatch: You are registered in Section ${studentSec}, but this attendance session is for Section ${sessionSec} (${s.subject?.subject_name}). You can only mark attendance for your registered section.`
                );
              }
            }
          })
          .catch(() => {});
      } else {
        setCrossSectionError(null);
      }
    }
  }, [urlSessionId, loading, sessions, studentInfo]);

  // QR Scanner Initialization
  useEffect(() => {
    if (scanning) {
      const scanner = new Html5QrcodeScanner(
        "qr-reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        /* verbose= */ false
      );
      scanner.render((decodedText) => {
        try {
          const url = new URL(decodedText);
          const scannedSession = url.searchParams.get('session');
          const scannedToken = url.searchParams.get('qrToken');
          if (scannedSession && scannedToken) {
            const foundSession = sessions.find(s => s.id === scannedSession);
            if (foundSession) {
              setSelectedSession(foundSession);
              setQrToken(scannedToken);
              setCrossSectionError(null);
              setError('');
            } else {
              api.get<{ session: AttendanceSession }>(`/attendance/sessions/${scannedSession}`)
                .then((res) => {
                  const s = res.session;
                  if (s && studentInfo) {
                    const sessionSec = s.section?.section_name || 'another section';
                    const studentSec = studentInfo.sectionName;
                    if (sessionSec !== studentSec) {
                      setCrossSectionError(
                        `Section mismatch: You are registered in Section ${studentSec}, but this attendance session is for Section ${sessionSec} (${s.subject?.subject_name}). You can only mark attendance for your registered section.`
                      );
                      setError('');
                    } else {
                      setError('This attendance session is no longer active.');
                    }
                  } else {
                    setError('The scanned attendance session is not active or available.');
                  }
                })
                .catch(() => {
                  setError('The scanned attendance session could not be verified.');
                });
            }
          }
          scanner.clear();
          setScanning(false);
        } catch (e) {
          setError('Invalid QR Code format.');
        }
      }, () => {});
      
      return () => {
        scanner.clear().catch(() => {});
      };
    }
  }, [scanning, sessions, studentInfo]);

  // Handle OTP input
  const handleOTPChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (value && !/^\d$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      const next = document.getElementById(`otp-${index + 1}`);
      next?.focus();
    }
  };

  const handleOTPKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      const prev = document.getElementById(`otp-${index - 1}`);
      prev?.focus();
    }
  };

  const handleOTPPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    const newOtp = [...otp];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    setOtp(newOtp);
    const nextEmpty = pasted.length < 6 ? pasted.length : 5;
    document.getElementById(`otp-${nextEmpty}`)?.focus();
  };

  // Request location
  const requestLocation = () => {
    setLocationStatus('requesting');
    if (!navigator.geolocation) {
      setLocationStatus('error');
      setError('Geolocation is not supported by your browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        setLocationStatus('granted');
      },
      (err) => {
        setLocationStatus('denied');
        if (err.code === err.PERMISSION_DENIED) {
          setError('Location permission denied. Please enable location access and try again.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setError('Location could not be detected. Please enable location services and try again.');
        } else {
          setError('Location request timed out. Please try again.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  // Submit attendance
  const handleSubmit = async () => {
    if (!selectedSession) {
      setError('Please select an attendance session.');
      return;
    }

    const otpValue = otp.join('');
    if (otpValue.length !== 6) {
      setError('Please enter the complete 6-digit OTP.');
      return;
    }

    if (!location) {
      setError('Location is required. Please allow location access.');
      requestLocation();
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const data = await api.post<MarkAttendanceResult>('/attendance/mark', {
        sessionId: selectedSession.id,
        otp: otpValue,
        qrToken: qrToken || undefined,
        latitude: location.lat,
        longitude: location.lon,
        accuracy: location.accuracy,
      });
      setResult(data);
      if (data.success) {
        fetchActiveSessions(false);
      }
    } catch (err: any) {
      try {
        // The error might contain structured data
        const errorData = JSON.parse(err.message);
        setResult(errorData);
      } catch {
        setResult({
          success: false,
          status: 'REJECTED',
          message: err.message || 'Failed to mark attendance.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Auto-request location when session is selected
  useEffect(() => {
    if (selectedSession && locationStatus === 'idle') {
      requestLocation();
    }
  }, [selectedSession]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // Show result
  if (result) {
    return (
      <div className="max-w-md mx-auto pt-8">
        <div className={`rounded-2xl p-8 text-center ${
          result.success
            ? 'bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-200'
            : 'bg-gradient-to-br from-red-50 to-pink-50 border-2 border-red-200'
        }`}>
          <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center text-4xl mb-4 ${
            result.success ? 'bg-emerald-100' : 'bg-red-100'
          }`}>
            {result.success ? '✓' : '✕'}
          </div>
          <h2 className={`text-2xl font-bold mb-2 ${
            result.success ? 'text-emerald-800' : 'text-red-800'
          }`}>
            {result.success ? 'Attendance Marked' : 'Attendance Not Marked'}
          </h2>
          <p className={`text-sm mb-4 ${
            result.success ? 'text-emerald-600' : 'text-red-600'
          }`}>
            {result.message}
          </p>

          {result.success && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between bg-white/60 rounded-lg px-4 py-2">
                <span className="text-slate-500">Subject</span>
                <span className="font-medium text-slate-700">{selectedSession?.subject?.subject_name}</span>
              </div>
              <div className="flex justify-between bg-white/60 rounded-lg px-4 py-2">
                <span className="text-slate-500">Time</span>
                <span className="font-medium text-slate-700">{new Date().toLocaleTimeString()}</span>
              </div>
              <div className="flex justify-between bg-white/60 rounded-lg px-4 py-2">
                <span className="text-slate-500">Location</span>
                <span className="font-medium text-emerald-600">✅ Verified</span>
              </div>
              {result.distance !== undefined && (
                <div className="flex justify-between bg-white/60 rounded-lg px-4 py-2">
                  <span className="text-slate-500">Distance</span>
                  <span className="font-medium text-slate-700">{result.distance}m from classroom</span>
                </div>
              )}
              <div className="flex justify-between bg-white/60 rounded-lg px-4 py-2">
                <span className="text-slate-500">Status</span>
                <span className={`font-medium ${
                  result.status === 'PRESENT' ? 'text-emerald-600' : 'text-amber-600'
                }`}>
                  {result.status}
                </span>
              </div>
            </div>
          )}

          {!result.success && result.message && (
            <div className="bg-white/60 rounded-lg p-3 text-sm text-red-700 mt-2">
              <p className="font-medium">Reason:</p>
              <p>{result.message}</p>
            </div>
          )}

          <button
            onClick={() => {
              setResult(null);
              setOtp(['', '', '', '', '', '']);
              setSelectedSession(null);
              setLocation(null);
              setLocationStatus('idle');
              fetchActiveSessions(false);
            }}
            className="mt-6 px-6 py-2 bg-slate-800 text-white rounded-xl text-sm font-medium"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Mark Attendance</h1>
        <p className="text-slate-500 text-sm">Enter OTP and verify your location</p>
      </div>

      {/* Student Profile Context Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-slate-800 text-base">{studentInfo?.name || 'Loading profile...'}</h2>
            {studentInfo?.username && (
              <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-bold rounded text-xs">
                @{studentInfo.username}
              </span>
            )}
          </div>
          <span className="inline-block px-3 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-xs font-bold uppercase">
            Section: {studentInfo?.sectionName || '-'}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
          <span>
            Roll No: <strong className="text-slate-800 font-mono">{studentInfo?.rollNumber || '-'}</strong>
          </span>
          <span>
            Dept: <strong className="text-slate-800">{studentInfo?.departmentName || '-'}</strong>
          </span>
        </div>
      </div>

      {/* Cross Section Error */}
      {crossSectionError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm">
          <div className="flex items-start gap-2">
            <span className="text-lg">🚫</span>
            <div>
              <p className="font-semibold">Section Notice</p>
              <p className="mt-0.5">{crossSectionError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Active Sessions */}
      {sessions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-4xl mb-3">📭</p>
          <p className="text-slate-700 font-semibold text-base">No Active Sessions</p>
          <p className="text-sm text-slate-500 mt-2">
            No active attendance sessions for Section {studentInfo?.sectionName || 'your section'}. Please wait for your faculty to start attendance for your section.
          </p>
        </div>
      ) : (
        <>
          {/* Session Selection */}
          <div className="flex justify-between items-end mb-2">
             <label className="text-sm font-medium text-slate-700">Active Session</label>
             {!scanning && (
               <button 
                 onClick={() => setScanning(true)} 
                 className="text-xs text-indigo-600 font-medium px-3 py-1 bg-indigo-50 rounded-lg hover:bg-indigo-100"
               >
                 📷 Scan QR
               </button>
             )}
          </div>

          {scanning && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4">
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm font-medium text-slate-700">Scan QR Code</p>
                <button onClick={() => setScanning(false)} className="text-xs text-slate-500">Cancel</button>
              </div>
              <div id="qr-reader" className="w-full"></div>
            </div>
          )}

          <div className="space-y-2">
            {sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedSession(s)}
                className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                  selectedSession?.id === s.id
                    ? 'border-indigo-500 bg-indigo-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <p className="font-semibold text-slate-800">{s.subject?.subject_name}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {s.faculty?.name} • {s.section?.section_name} • {s.classroom?.classroom_name}
                </p>
              </button>
            ))}
          </div>

          {selectedSession && (
            <>
              {qrToken && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2 text-emerald-700 text-sm">
                  <span className="text-lg">✅</span>
                  <span className="font-medium">QR Code Verified</span>
                </div>
              )}

              {/* OTP Input */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <label className="block text-sm font-medium text-slate-700 mb-3 text-center">
                  Enter 6-Digit OTP
                </label>
                <div className="flex justify-center gap-2" onPaste={handleOTPPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      id={`otp-${i}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOTPChange(i, e.target.value)}
                      onKeyDown={(e) => handleOTPKeyDown(i, e)}
                      className="w-12 h-14 text-center text-xl font-bold border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                      autoFocus={i === 0}
                    />
                  ))}
                </div>
              </div>

              {/* Location Status */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      locationStatus === 'granted' ? 'bg-emerald-100 text-emerald-600' :
                      locationStatus === 'denied' || locationStatus === 'error' ? 'bg-red-100 text-red-600' :
                      locationStatus === 'requesting' ? 'bg-blue-100 text-blue-600' :
                      'bg-slate-100 text-slate-500'
                    }`}>
                      {locationStatus === 'granted' ? '📍' :
                       locationStatus === 'requesting' ? '⏳' :
                       locationStatus === 'denied' ? '🚫' : '📍'}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-700">Location Verification</p>
                      <p className="text-xs text-slate-400">
                        {locationStatus === 'idle' && 'Location will be requested when you submit'}
                        {locationStatus === 'requesting' && 'Requesting location...'}
                        {locationStatus === 'granted' && `Location obtained (±${Math.round(location?.accuracy || 0)}m)`}
                        {locationStatus === 'denied' && 'Location access denied'}
                        {locationStatus === 'error' && 'Location error'}
                      </p>
                    </div>
                  </div>
                  {(locationStatus === 'denied' || locationStatus === 'error') && (
                    <button
                      onClick={requestLocation}
                      className="text-xs text-indigo-600 font-medium"
                    >
                      Retry
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 mt-2 px-1">
                  Your location is used only to verify that you are within the permitted attendance area.
                </p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <button
                onClick={handleSubmit}
                disabled={submitting || otp.join('').length !== 6}
                className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold rounded-2xl shadow-lg shadow-emerald-500/25 hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-lg"
              >
                {submitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Verifying...
                  </span>
                ) : (
                  '✓ Submit Attendance'
                )}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
