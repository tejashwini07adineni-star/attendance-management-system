import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { SubjectAttendance, Student as StudentType } from '../../types';

export default function StudentDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/student')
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

  const student = data?.student;
  const overallPct = data?.overallPercentage || 0;

  const getAttendanceColor = (pct: number) => {
    if (pct >= 85) return { bg: 'bg-emerald-100', text: 'text-emerald-700', bar: 'from-emerald-500 to-teal-500', label: 'Good' };
    if (pct >= 75) return { bg: 'bg-amber-100', text: 'text-amber-700', bar: 'from-amber-500 to-orange-500', label: 'Warning' };
    return { bg: 'bg-red-100', text: 'text-red-700', bar: 'from-red-500 to-pink-500', label: 'Critical' };
  };

  const overallColor = getAttendanceColor(overallPct);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Student Profile Card */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center text-2xl font-bold shadow-inner">
              {student?.name?.[0]}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-xl font-bold">{student?.name}</h1>
                <span className="px-2.5 py-0.5 bg-white/20 text-white rounded-md text-xs font-mono font-bold">
                  @{student?.user?.username || (localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')!).username : '')}
                </span>
              </div>
              <p className="text-indigo-100 text-sm font-medium">
                Roll Number: <span className="font-mono font-bold text-white">{student?.student_roll_number}</span>
              </p>
              <p className="text-indigo-200 text-xs mt-0.5">
                Department: <span className="font-semibold text-white">{student?.department?.name} ({student?.department?.code})</span>
              </p>
            </div>
          </div>

          <div className="flex sm:flex-col items-start sm:items-end justify-between border-t sm:border-t-0 border-white/10 pt-3 sm:pt-0">
            <span className="px-3 py-1 bg-white/20 backdrop-blur-sm text-white rounded-lg text-xs font-bold uppercase tracking-wider">
              Section: {student?.section?.section_name}
            </span>
            <span className="text-xs text-indigo-200 mt-1">
              Year {student?.year} • Sem {student?.semester || 1}
            </span>
          </div>
        </div>
      </div>

      {/* Overall Attendance */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-800">Overall Attendance</h3>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${overallColor.bg} ${overallColor.text}`}>
            {overallColor.label}
          </span>
        </div>
        <div className="flex items-center gap-6">
          <div className="relative w-24 h-24 flex-shrink-0">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="10" />
              <circle
                cx="50" cy="50" r="40" fill="none"
                stroke={overallPct >= 85 ? '#10b981' : overallPct >= 75 ? '#f59e0b' : '#ef4444'}
                strokeWidth="10"
                strokeDasharray={`${overallPct * 2.51} 251`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xl font-bold text-slate-800">{overallPct}%</span>
            </div>
          </div>
          <div className="flex-1">
            <p className="text-sm text-slate-500">
              Classes Attended: <span className="font-semibold text-slate-700">{data?.totalPresent || 0}</span>
            </p>
            <p className="text-sm text-slate-500">
              Total Classes: <span className="font-semibold text-slate-700">{data?.totalClasses || 0}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Subject-wise Attendance */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">Subject-wise Attendance</h3>
        <div className="space-y-4">
          {data?.subjectAttendance?.map((subject: SubjectAttendance) => {
            const color = getAttendanceColor(subject.percentage);
            return (
              <div key={subject.subjectCode} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{subject.subjectName}</p>
                    <p className="text-xs text-slate-400">{subject.subjectCode} • {subject.present}/{subject.total} classes</p>
                  </div>
                  <span className={`text-lg font-bold ${color.text}`}>{subject.percentage}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${color.bar} rounded-full transition-all duration-500`}
                    style={{ width: `${subject.percentage}%` }}
                  ></div>
                </div>
              </div>
            );
          })}
          {(!data?.subjectAttendance || data.subjectAttendance.length === 0) && (
            <p className="text-center text-sm text-slate-400 py-4">No attendance data yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
