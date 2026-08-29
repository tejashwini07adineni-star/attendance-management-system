import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { ReportSummaryResponse } from '../../types';

export default function ReportsPage() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);

  // Filter States
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Report Data
  const [report, setReport] = useState<ReportSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<any[]>('/departments').catch(() => []),
      api.get<any[]>('/sections').catch(() => []),
      api.get<any[]>('/subjects').catch(() => []),
    ]).then(([deptRes, secRes, subRes]) => {
      setDepartments(Array.isArray(deptRes) ? deptRes : []);
      setSections(Array.isArray(secRes) ? secRes : []);
      setSubjects(Array.isArray(subRes) ? subRes : []);
    });
  }, []);

  const handleGenerateReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (departmentId) params.append('departmentId', departmentId);
      if (sectionId) params.append('sectionId', sectionId);
      if (subjectId) params.append('subjectId', subjectId);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await api.get<ReportSummaryResponse>(`/crud/reports/summary?${params.toString()}`);
      setReport(res);
    } catch (err: any) {
      setError(err.message || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleGenerateReport();
  }, []);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (departmentId) params.append('departmentId', departmentId);
      if (sectionId) params.append('sectionId', sectionId);
      if (subjectId) params.append('subjectId', subjectId);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      await api.download(`/crud/reports/export/csv?${params.toString()}`, `attendance_report_${Date.now()}.csv`);
    } catch (err: any) {
      alert(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Academic Attendance Reports</h1>
          <p className="text-slate-500 text-sm">Analytics, attendance percentages, and defaulter tracking</p>
        </div>
        <button
          onClick={handleExportCSV}
          disabled={exporting || !report?.students?.length}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg shadow-sm flex items-center gap-2 disabled:opacity-50 transition-colors"
        >
          <span>📥</span> {exporting ? 'Exporting...' : 'Export to CSV'}
        </button>
      </div>

      {/* FILTER PANEL */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Report Filters</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
            >
              <option value="">All Sections</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.section_name} (Yr {s.year})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
            >
              <option value="">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>{sub.subject_name} ({sub.subject_code})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={handleGenerateReport}
            disabled={loading}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
          >
            {loading ? 'Filtering...' : 'Apply Filters'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* KPI METRICS */}
      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase">Total Sessions</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{report.summary?.totalSessionsHeld ?? 0}</p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase">Total Students</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{report.summary?.totalStudents ?? 0}</p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase">Average Attendance</p>
            <p className={`text-2xl font-bold mt-1 ${
              (report.summary?.avgAttendance ?? 0) >= 75 ? 'text-emerald-600' : 'text-amber-600'
            }`}>
              {report.summary?.avgAttendance ?? 0}%
            </p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase">Defaulters (&lt;75%)</p>
            <p className="text-2xl font-bold text-red-600 mt-1">
              {report.summary?.defaultersCount ?? report.students?.filter((s) => s.percentage < 75).length ?? 0}
            </p>
          </div>
        </div>
      )}

      {/* STUDENT BREAKDOWN TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800">Student Attendance Breakdown</h2>
          <span className="text-xs text-slate-500">{report?.students?.length || 0} students evaluated</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Roll No</th>
                <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Student Name</th>
                <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Department</th>
                <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Section</th>
                <th className="text-center py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Conducted</th>
                <th className="text-center py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Attended</th>
                <th className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Percentage</th>
                <th className="text-center py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase">Defaulter Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report?.students?.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-800">{s.rollNumber}</td>
                  <td className="py-3 px-4 text-slate-900 font-medium">{s.name}</td>
                  <td className="py-3 px-4 text-slate-600">{s.department}</td>
                  <td className="py-3 px-4 text-slate-600">{s.section}</td>
                  <td className="py-3 px-4 text-center font-medium text-slate-700">{s.totalHeld}</td>
                  <td className="py-3 px-4 text-center font-medium text-emerald-600">{s.presentCount}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-24 bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            s.percentage >= 75 ? 'bg-emerald-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${Math.min(100, s.percentage)}%` }}
                        />
                      </div>
                      <span className={`text-xs font-bold ${
                        s.percentage >= 75 ? 'text-emerald-700' : 'text-red-600'
                      }`}>
                        {s.percentage}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {s.isDefaulter || s.percentage < 75 ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                        DEFAULTER
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                        ELIGIBLE
                      </span>
                    )}
                  </td>
                </tr>
              ))}

              {(!report?.students || report.students.length === 0) && !loading && (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    No attendance records match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
