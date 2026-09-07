import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { FacultySubject, ClassSchedule, StudentRosterResponse } from '../../types';

export default function FacultyDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [startingSlotId, setStartingSlotId] = useState<string | null>(null);

  // Student Roster Modal State
  const [rosterModalOpen, setRosterModalOpen] = useState(false);
  const [selectedRosterTarget, setSelectedRosterTarget] = useState<{
    sectionId: string;
    sectionName: string;
    subjectId?: string;
    subjectName?: string;
    subjectCode?: string;
    departmentName?: string;
    slot?: ClassSchedule;
  } | null>(null);
  const [rosterData, setRosterData] = useState<StudentRosterResponse | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');

  useEffect(() => {
    api.get('/dashboard/faculty')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleOpenRoster = async (target: {
    sectionId: string;
    sectionName: string;
    subjectId?: string;
    subjectName?: string;
    subjectCode?: string;
    departmentName?: string;
    slot?: ClassSchedule;
  }) => {
    setSelectedRosterTarget(target);
    setRosterSearch('');
    setRosterModalOpen(true);
    setRosterLoading(true);
    try {
      const url = target.subjectId
        ? `/faculty/roster/${target.sectionId}?subjectId=${target.subjectId}`
        : `/faculty/roster/${target.sectionId}`;
      const res = await api.get<StudentRosterResponse>(url);
      setRosterData(res);
    } catch (err: any) {
      alert(err.message || 'Failed to load student roster.');
      setRosterModalOpen(false);
    } finally {
      setRosterLoading(false);
    }
  };

  const handleStartScheduledAttendance = async (slot: ClassSchedule) => {
    setStartingSlotId(slot.id);
    try {
      const result = await api.post<any>('/attendance/sessions', {
        subjectId: slot.subject_id,
        sectionId: slot.section_id,
        classroomId: slot.classroom_id,
        period: slot.period,
      });

      navigate(`/faculty/live-attendance/${result.session.id}`, {
        state: { otp: result.otp, session: result.session },
      });
    } catch (err: any) {
      alert(err.message || 'Failed to start attendance session.');
    } finally {
      setStartingSlotId(null);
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

      {/* Today's Scheduled Classes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Today's Scheduled Classes</h2>
            <p className="text-sm text-slate-500">
              Classes assigned to you for today. View the student roster or start attendance with 1-click.
            </p>
          </div>
          <span className="px-3 py-1 bg-indigo-50 text-indigo-700 font-semibold text-xs rounded-lg border border-indigo-100 uppercase tracking-wider">
            {new Date().toLocaleDateString('en-US', { weekday: 'long' })}
          </span>
        </div>

        {data?.todaysSchedule && data.todaysSchedule.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.todaysSchedule.map((slot: ClassSchedule) => {
              const deptName = slot.section?.department?.name || slot.subject?.department?.name || slot.section?.department?.code || slot.subject?.department?.code || 'Engineering';

              return (
                <div
                  key={slot.id}
                  className="bg-slate-50 rounded-2xl border border-slate-200 p-5 flex flex-col justify-between hover:border-indigo-300 hover:shadow-md transition-all"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-lg text-xs font-bold tracking-wide">
                        ⏰ {slot.start_time}–{slot.end_time} • Period {slot.period}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm">
                        Enrolled: {slot.enrolledCount ?? 0} students
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-800 text-lg">
                        {slot.subject?.subject_name} — <span className="text-indigo-600 font-semibold">{slot.subject?.subject_code}</span>
                      </h3>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        Department: <span className="font-semibold text-slate-700">{deptName}</span>
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 space-y-1.5 text-sm text-slate-600">
                      <p className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">Section:</span>
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded font-semibold text-xs">
                          {slot.section?.section_name}
                        </span>
                      </p>
                      <p className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">Classroom:</span>
                        <span className="text-slate-800 font-medium">
                          {slot.classroom?.classroom_name} ({slot.classroom?.building || 'Main Block'})
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenRoster({
                        sectionId: slot.section_id,
                        sectionName: slot.section?.section_name || 'Section',
                        subjectId: slot.subject_id,
                        subjectName: slot.subject?.subject_name,
                        subjectCode: slot.subject?.subject_code,
                        departmentName: deptName,
                        slot,
                      })}
                      className="w-full sm:w-1/2 py-2.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-xl text-sm border border-indigo-200 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <span>👥 VIEW STUDENTS</span>
                    </button>

                    {slot.hasActiveSession ? (
                      <button
                        onClick={() => navigate(`/faculty/live-attendance/${slot.activeSessionId}`)}
                        className="w-full sm:w-1/2 py-2.5 px-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow-md flex items-center justify-center gap-2 transition-colors"
                      >
                        <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                        LIVE NOW
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStartScheduledAttendance(slot)}
                        disabled={startingSlotId === slot.id}
                        className="w-full sm:w-1/2 py-2.5 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 hover:shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {startingSlotId === slot.id ? (
                          <span>Starting...</span>
                        ) : (
                          <span>▶ START ATTENDANCE</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-400 text-center py-6">
            No classes scheduled for today.
          </p>
        )}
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
              className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200/80 hover:border-indigo-200 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white text-sm font-bold shadow-sm">
                  {a.subject?.subject_code?.slice(0, 2)}
                </div>
                <div>
                  <p className="font-semibold text-slate-800 text-sm">{a.subject?.subject_name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Section: <span className="font-semibold text-slate-700">{a.section?.section_name}</span> • Code: {a.subject?.subject_code} • {a.enrolledCount ?? 0} students
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleOpenRoster({
                  sectionId: a.section_id,
                  sectionName: a.section?.section_name || 'Section',
                  subjectId: a.subject_id,
                  subjectName: a.subject?.subject_name,
                  subjectCode: a.subject?.subject_code,
                  departmentName: a.section?.department?.name || a.section?.department?.code,
                })}
                className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-lg border border-slate-200 hover:border-indigo-200 transition-colors shadow-sm"
              >
                👥 View Roster
              </button>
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

      {/* Student Roster Modal */}
      {rosterModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-200 flex items-start justify-between bg-slate-50/80">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 text-xs font-bold rounded-md uppercase tracking-wide">
                    {selectedRosterTarget?.sectionName}
                  </span>
                  <span className="px-2.5 py-0.5 bg-slate-200 text-slate-700 text-xs font-semibold rounded-md">
                    Department: {selectedRosterTarget?.departmentName || rosterData?.section?.department?.name || 'CSE'}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-800">
                  {selectedRosterTarget?.sectionName} — {selectedRosterTarget?.subjectName || rosterData?.subject?.subject_name || 'Student Roster'}
                </h2>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  Total Enrolled: <span className="font-bold text-slate-800">{rosterData?.enrolledCount ?? 0}</span> students
                  {selectedRosterTarget?.subjectCode && ` • Code: ${selectedRosterTarget.subjectCode}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {/* Modal Search Bar */}
            <div className="p-4 border-b border-slate-100 bg-white">
              <input
                type="text"
                placeholder="Search students by name or roll number..."
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
            </div>

            {/* Modal Body / Table */}
            <div className="p-6 overflow-y-auto flex-1">
              {rosterLoading ? (
                <div className="flex flex-col items-center justify-center py-12 space-y-3">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                  <p className="text-sm text-slate-500">Loading student roster...</p>
                </div>
              ) : rosterData && rosterData.students.length > 0 ? (
                (() => {
                  const filteredStudents = rosterData.students.filter(
                    (s) =>
                      s.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
                      s.student_roll_number.toLowerCase().includes(rosterSearch.toLowerCase()) ||
                      (s.username && s.username.toLowerCase().includes(rosterSearch.toLowerCase()))
                  );

                  if (filteredStudents.length === 0) {
                    return (
                      <p className="text-sm text-slate-400 text-center py-8">
                        No students matching "{rosterSearch}".
                      </p>
                    );
                  }

                  return (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500 font-semibold text-left">
                            <th className="py-2.5 px-3 w-12">#</th>
                            <th className="py-2.5 px-3">Student Name</th>
                            <th className="py-2.5 px-3">Username</th>
                            <th className="py-2.5 px-3">Roll Number</th>
                            <th className="py-2.5 px-3">Department</th>
                            <th className="py-2.5 px-3">Section</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredStudents.map((student, idx) => (
                            <tr key={student.id} className="hover:bg-indigo-50/40 transition-colors">
                              <td className="py-3 px-3 text-slate-400 font-mono text-xs">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-3 font-semibold text-slate-800">
                                {student.name}
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-mono text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded text-xs font-bold">
                                  {student.username || '-'}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-mono font-bold text-slate-700">
                                {student.student_roll_number}
                              </td>
                              <td className="py-3 px-3 text-slate-600 text-xs font-medium">
                                {student.department?.code || student.department?.name || '-'}
                              </td>
                              <td className="py-3 px-3">
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs font-semibold border border-slate-200/60">
                                  {student.section?.section_name || selectedRosterTarget?.sectionName}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()
              ) : (
                <div className="text-center py-10">
                  <p className="text-slate-400 text-sm">No active students enrolled in this section.</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-600 font-medium">
                Total Enrolled: <span className="font-bold text-slate-900">{rosterData?.enrolledCount ?? 0}</span> students
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRosterModalOpen(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold border border-slate-200 transition-colors"
                >
                  Close
                </button>
                {selectedRosterTarget?.slot && (
                  <button
                    type="button"
                    onClick={() => {
                      const slot = selectedRosterTarget.slot!;
                      setRosterModalOpen(false);
                      handleStartScheduledAttendance(slot);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-sm font-bold shadow-md shadow-emerald-600/20 transition-all"
                  >
                    ▶ Start Attendance
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
