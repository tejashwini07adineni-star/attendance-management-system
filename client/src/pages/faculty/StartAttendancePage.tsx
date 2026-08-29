import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { FacultySubject, Classroom } from '../../types';

export default function StartAttendancePage() {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<FacultySubject[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedAssignment, setSelectedAssignment] = useState('');
  const [selectedClassroom, setSelectedClassroom] = useState('');
  const [period, setPeriod] = useState(1);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get<any>('/dashboard/faculty'),
      api.get<Classroom[]>('/classrooms'),
    ]).then(([dash, rooms]) => {
      setAssignments(dash.assignments || []);
      setClassrooms(rooms);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleStart = async () => {
    if (!selectedAssignment || !selectedClassroom) {
      setError('Please select a subject/section and classroom.');
      return;
    }

    const assignment = assignments.find(a => a.id === selectedAssignment);
    if (!assignment) return;

    setStarting(true);
    setError('');

    try {
      const result = await api.post<any>('/attendance/sessions', {
        subjectId: assignment.subject_id,
        sectionId: assignment.section_id,
        classroomId: selectedClassroom,
        period,
      });

      // Navigate to live attendance page with OTP
      navigate(`/faculty/live-attendance/${result.session.id}`, {
        state: { otp: result.otp, session: result.session },
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Start Attendance</h1>
        <p className="text-slate-500 text-sm">Select subject, section and classroom to begin</p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        {/* Subject/Section Selection */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Subject & Section
          </label>
          <div className="space-y-2">
            {assignments.map((a) => (
              <label
                key={a.id}
                className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedAssignment === a.id
                    ? 'border-indigo-500 bg-indigo-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="assignment"
                  value={a.id}
                  checked={selectedAssignment === a.id}
                  onChange={() => setSelectedAssignment(a.id)}
                  className="sr-only"
                />
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                  selectedAssignment === a.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}>
                  {a.subject?.subject_code?.slice(0, 2)}
                </div>
                <div>
                  <p className="font-medium text-slate-800">{a.subject?.subject_name}</p>
                  <p className="text-xs text-slate-500">
                    {a.section?.section_name} • {a.subject?.subject_code}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Classroom */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Classroom</label>
          <select
            value={selectedClassroom}
            onChange={(e) => setSelectedClassroom(e.target.value)}
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="">Select Classroom</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.classroom_name} — {c.building} {c.floor ? `(Floor ${c.floor})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Period */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Period</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`w-10 h-10 rounded-lg font-medium text-sm transition-all ${
                  period === p
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Start Button */}
        <button
          onClick={handleStart}
          disabled={starting || !selectedAssignment || !selectedClassroom}
          className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-lg"
        >
          {starting ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Starting...
            </span>
          ) : (
            '▶ START ATTENDANCE'
          )}
        </button>
      </div>
    </div>
  );
}
