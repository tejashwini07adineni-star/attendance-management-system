import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

export default function AdminCrudPage({ entityType }: { entityType: string }) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dropdown reference data
  const [departments, setDepartments] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [facultyList, setFacultyList] = useState<any[]>([]);

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // GPS state for classroom modal
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ lat?: number; lng?: number }>({});

  const endpoints: Record<string, string> = {
    students: '/students',
    faculty: '/faculty',
    departments: '/departments',
    subjects: '/subjects',
    sections: '/sections',
    classrooms: '/classrooms',
    corrections: '/corrections',
  };

  const titles: Record<string, string> = {
    students: 'Students',
    faculty: 'Faculty',
    departments: 'Departments',
    subjects: 'Subjects',
    sections: 'Sections',
    classrooms: 'Classrooms',
    corrections: 'Attendance Corrections',
  };

  const loadReferenceData = async () => {
    try {
      const [deptRes, secRes, facRes] = await Promise.all([
        api.get<any[]>('/departments').catch(() => []),
        api.get<any[]>('/sections').catch(() => []),
        api.get<any[]>('/faculty').catch(() => []),
      ]);
      setDepartments(Array.isArray(deptRes) ? deptRes : []);
      setSections(Array.isArray(secRes) ? secRes : []);
      setFacultyList(Array.isArray(facRes) ? facRes : []);
    } catch {
      // Best-effort reference data loading
    }
  };

  const loadData = () => {
    setLoading(true);
    setError(null);
    const endpoint = endpoints[entityType] || `/${entityType}`;
    api.get<any>(endpoint)
      .then((res) => {
        setData(Array.isArray(res) ? res : res.students || res.faculty || res.logs || []);
      })
      .catch((err) => {
        console.error(err);
        setError(`Unable to load ${titles[entityType]?.toLowerCase() || entityType}.`);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReferenceData();
    loadData();
  }, [entityType]);

  const handleStatusToggle = async (item: any, newStatus: string) => {
    try {
      if (entityType === 'students' || entityType === 'faculty') {
        await api.put(`/${entityType}/${item.id}`, { status: newStatus });
      } else {
        await api.put(`/${entityType}/${item.id}`, { status: newStatus });
      }
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handleCorrectionAction = async (id: string, action: 'approve' | 'reject') => {
    try {
      await api.put(`/corrections/${id}/${action}`, { notes: `Processed by administrator` });
      alert(`Correction request ${action}d successfully.`);
      loadData();
    } catch (err: any) {
      alert(err.message || `Failed to ${action} correction.`);
    }
  };

  const handleUseCurrentGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: parseFloat(pos.coords.latitude.toFixed(7)),
          lng: parseFloat(pos.coords.longitude.toFixed(7)),
        });
        setGpsLoading(false);
      },
      (err) => {
        alert('Could not obtain location: ' + err.message);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setModalError(null);
    setModalLoading(true);
    const formData = new FormData(e.currentTarget);
    const payload = Object.fromEntries(formData.entries());

    try {
      if (entityType === 'students') {
        payload.username = payload.studentRollNumber;
      } else if (entityType === 'faculty') {
        payload.username = payload.employeeId;
      }

      await api.post(endpoints[entityType] || `/${entityType}`, payload);
      setShowAddModal(false);
      loadData();
    } catch (err: any) {
      setModalError(err.message || 'Creation failed');
    } finally {
      setModalLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingItem) return;
    setModalError(null);
    setModalLoading(true);
    const formData = new FormData(e.currentTarget);
    const payload = Object.fromEntries(formData.entries());

    try {
      await api.put(`${endpoints[entityType] || `/${entityType}`}/${editingItem.id}`, payload);
      setEditingItem(null);
      loadData();
    } catch (err: any) {
      setModalError(err.message || 'Update failed');
    } finally {
      setModalLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
        <p className="text-slate-500 font-medium">Loading {titles[entityType]?.toLowerCase() || entityType}...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center text-red-500 mb-2">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-slate-800">{error}</h2>
        <button
          onClick={loadData}
          className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const columns = getColumnsForType(
    entityType,
    handleStatusToggle,
    (item) => {
      setModalError(null);
      setGpsCoords({ lat: item.latitude, lng: item.longitude });
      setEditingItem(item);
    },
    handleCorrectionAction
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{titles[entityType] || entityType}</h1>
          <p className="text-slate-500 text-sm">{data.length} records found</p>
        </div>
        {entityType !== 'corrections' && (
          <button
            onClick={() => {
              setModalError(null);
              setGpsCoords({});
              setShowAddModal(true);
            }}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 shadow-sm flex items-center gap-1.5"
          >
            <span>+</span> Add {titles[entityType]?.slice(0, -1) || 'Item'}
          </button>
        )}
      </div>

      {/* CREATE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Add New {titles[entityType]?.slice(0, -1) || entityType}</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 text-xl leading-none">✕</button>
            </div>

            {modalError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {renderFormFields(entityType, null, departments, sections, facultyList, gpsCoords, setGpsCoords, handleUseCurrentGPS, gpsLoading)}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium text-sm disabled:opacity-50"
                >
                  {modalLoading ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit {titles[entityType]?.slice(0, -1) || entityType}</h3>
              <button onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-600 text-xl leading-none">✕</button>
            </div>

            {modalError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {modalError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              {renderFormFields(entityType, editingItem, departments, sections, facultyList, gpsCoords, setGpsCoords, handleUseCurrentGPS, gpsLoading)}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium text-sm disabled:opacity-50"
                >
                  {modalLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="text-left py-3.5 px-4 text-slate-600 font-semibold text-xs uppercase tracking-wider">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((item: any, idx) => (
                <tr key={item.id || idx} className="hover:bg-slate-50 transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className="py-3.5 px-4 text-slate-700 align-middle">
                      {col.render ? col.render(item) : getNestedValue(item, col.key)}
                    </td>
                  ))}
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="text-center py-12 text-slate-400">
                    No records found in this category.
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

function getNestedValue(obj: any, path: string): string {
  const val = path.split('.').reduce((acc, key) => acc?.[key], obj);
  return val !== null && val !== undefined ? String(val) : '-';
}

function renderFormFields(
  type: string,
  item: any | null,
  departments: any[],
  sections: any[],
  facultyList: any[],
  gpsCoords: { lat?: number; lng?: number },
  setGpsCoords: (coords: { lat?: number; lng?: number }) => void,
  handleUseCurrentGPS: () => void,
  gpsLoading: boolean
) {
  switch (type) {
    case 'departments':
      return (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department Code</label>
            <input required name="code" defaultValue={item?.code || ''} placeholder="e.g. CSE" className="w-full px-3 py-2 border rounded-lg uppercase" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department Name</label>
            <input required name="name" defaultValue={item?.name || ''} placeholder="e.g. Computer Science and Engineering" className="w-full px-3 py-2 border rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Head of Department (HOD)</label>
            <select name="hod_id" defaultValue={item?.hod_id || ''} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="">-- No HOD Assigned --</option>
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.employee_id})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select name="status" defaultValue={item?.status || 'ACTIVE'} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
        </>
      );

    case 'sections':
      return (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select required name="departmentId" defaultValue={item?.department_id || ''} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="">-- Select Department --</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Year (1-4)</label>
              <input required name="year" type="number" min="1" max="4" defaultValue={item?.year || 1} className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester (1-8)</label>
              <input required name="semester" type="number" min="1" max="8" defaultValue={item?.semester || 1} className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Section Name</label>
            <input required name="sectionName" defaultValue={item?.section_name || ''} placeholder="e.g. A, B, C" className="w-full px-3 py-2 border rounded-lg uppercase" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select name="status" defaultValue={item?.status || 'ACTIVE'} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
        </>
      );

    case 'subjects':
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Code</label>
              <input required name="subjectCode" defaultValue={item?.subject_code || ''} placeholder="e.g. CS501" className="w-full px-3 py-2 border rounded-lg uppercase" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Credits</label>
              <input required name="credits" type="number" min="1" max="10" defaultValue={item?.credits || 3} className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name</label>
            <input required name="subjectName" defaultValue={item?.subject_name || ''} placeholder="e.g. Operating Systems" className="w-full px-3 py-2 border rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select required name="departmentId" defaultValue={item?.department_id || ''} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="">-- Select Department --</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester (1-8)</label>
              <input required name="semester" type="number" min="1" max="8" defaultValue={item?.semester || 1} className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select name="status" defaultValue={item?.status || 'ACTIVE'} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
        </>
      );

    case 'classrooms':
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room Number / Name</label>
              <input required name="classroomName" defaultValue={item?.classroom_name || ''} placeholder="e.g. LH-101" className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Building</label>
              <input required name="building" defaultValue={item?.building || ''} placeholder="e.g. Main Block" className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Floor (Optional)</label>
              <input name="floor" defaultValue={item?.floor || ''} placeholder="e.g. 1st Floor" className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Allowed Radius (Meters)</label>
              <input required name="allowedRadius" type="number" min="10" max="500" defaultValue={item?.allowed_radius || 50} className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>

          <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-900">GPS Geofence Coordinates</span>
              <button
                type="button"
                onClick={handleUseCurrentGPS}
                disabled={gpsLoading}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-medium transition-colors"
              >
                {gpsLoading ? 'Detecting...' : '📍 Use Current GPS'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Latitude</label>
                <input
                  required
                  step="any"
                  name="latitude"
                  value={gpsCoords.lat !== undefined ? gpsCoords.lat : (item?.latitude ?? '')}
                  onChange={(e) => setGpsCoords({ ...gpsCoords, lat: parseFloat(e.target.value) })}
                  placeholder="e.g. 17.4447"
                  className="w-full px-2.5 py-1.5 border rounded text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Longitude</label>
                <input
                  required
                  step="any"
                  name="longitude"
                  value={gpsCoords.lng !== undefined ? gpsCoords.lng : (item?.longitude ?? '')}
                  onChange={(e) => setGpsCoords({ ...gpsCoords, lng: parseFloat(e.target.value) })}
                  placeholder="e.g. 78.3498"
                  className="w-full px-2.5 py-1.5 border rounded text-xs bg-white"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select name="status" defaultValue={item?.status || 'ACTIVE'} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
        </>
      );

    case 'faculty':
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Employee / Faculty ID</label>
              <input required name="employeeId" defaultValue={item?.employee_id || ''} placeholder="e.g. FAC-001" className="w-full px-3 py-2 border rounded-lg uppercase" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input required name="name" defaultValue={item?.name || ''} placeholder="e.g. Dr. John Doe" className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input name="email" type="email" defaultValue={item?.email || ''} placeholder="e.g. john@college.edu" className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile / Phone</label>
              <input name="phone" defaultValue={item?.phone || ''} placeholder="e.g. 9876543210" className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select required name="departmentId" defaultValue={item?.department_id || ''} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="">-- Select Department --</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
              <input name="designation" defaultValue={item?.designation || 'Assistant Professor'} placeholder="e.g. Associate Professor" className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">System Role</label>
              <select required name="role" defaultValue={item?.user?.role || 'FACULTY'} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="FACULTY">Faculty</option>
                <option value="HOD">HOD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select name="status" defaultValue={item?.status || 'ACTIVE'} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
        </>
      );

    case 'students':
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Roll Number</label>
              <input required name="studentRollNumber" defaultValue={item?.student_roll_number || ''} placeholder="e.g. 24CSE001" className="w-full px-3 py-2 border rounded-lg uppercase" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input required name="name" defaultValue={item?.name || ''} placeholder="e.g. Rahul Sharma" className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input name="email" type="email" defaultValue={item?.email || ''} placeholder="e.g. rahul@college.edu" className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile / Phone</label>
              <input name="phone" defaultValue={item?.phone || ''} placeholder="e.g. 9876543210" className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select required name="departmentId" defaultValue={item?.department_id || ''} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="">-- Select Department --</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
              <select required name="sectionId" defaultValue={item?.section_id || ''} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="">-- Section --</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.section_name} (Yr {s.year})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Year (1-4)</label>
              <input required name="year" type="number" min="1" max="4" defaultValue={item?.year || 1} className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester (1-8)</label>
              <input required name="semester" type="number" min="1" max="8" defaultValue={item?.semester || 1} className="w-full px-3 py-2 border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select name="status" defaultValue={item?.status || 'ACTIVE'} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
        </>
      );

    default:
      return null;
  }
}

function getColumnsForType(
  type: string,
  handleStatusChange: (item: any, status: string) => void,
  handleEditClick: (item: any) => void,
  handleCorrectionAction: (id: string, action: 'approve' | 'reject') => void
): { key: string; label: string; render?: (item: any) => React.ReactNode }[] {
  switch (type) {
    case 'students':
      return [
        { key: 'student_roll_number', label: 'Roll No' },
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'department.name', label: 'Department' },
        { key: 'section.section_name', label: 'Section' },
        { key: 'year', label: 'Year' },
        { key: 'phone', label: 'Mobile' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{item.status}</span>
          ),
        },
        {
          key: 'user.status', label: 'Account',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.user?.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 
              item.user?.status === 'AUTHORIZED' ? 'bg-indigo-100 text-indigo-700' :
              'bg-slate-100 text-slate-700'
            }`}>{item.user?.status || '-'}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            <div className="flex space-x-2">
              <button onClick={() => handleEditClick(item)} className="text-indigo-600 hover:text-indigo-900 text-xs font-medium">Edit</button>
              {item.status === 'ACTIVE' ? (
                <button onClick={() => handleStatusChange(item, 'INACTIVE')} className="text-red-600 hover:text-red-900 text-xs font-medium">Deactivate</button>
              ) : (
                <button onClick={() => handleStatusChange(item, 'ACTIVE')} className="text-emerald-600 hover:text-emerald-900 text-xs font-medium">Activate</button>
              )}
            </div>
          )
        }
      ];

    case 'faculty':
      return [
        { key: 'employee_id', label: 'Employee ID' },
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'department.name', label: 'Department' },
        { key: 'designation', label: 'Designation' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{item.status}</span>
          ),
        },
        {
          key: 'user.role', label: 'Role',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.user?.role === 'HOD' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
            }`}>{item.user?.role || 'FACULTY'}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            <div className="flex space-x-2">
              <button onClick={() => handleEditClick(item)} className="text-indigo-600 hover:text-indigo-900 text-xs font-medium">Edit</button>
              {item.status === 'ACTIVE' ? (
                <button onClick={() => handleStatusChange(item, 'INACTIVE')} className="text-red-600 hover:text-red-900 text-xs font-medium">Deactivate</button>
              ) : (
                <button onClick={() => handleStatusChange(item, 'ACTIVE')} className="text-emerald-600 hover:text-emerald-900 text-xs font-medium">Activate</button>
              )}
            </div>
          )
        }
      ];

    case 'departments':
      return [
        { key: 'code', label: 'Code' },
        { key: 'name', label: 'Department Name' },
        { key: 'hod.name', label: 'HOD' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status !== 'INACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{item.status || 'ACTIVE'}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            <div className="flex space-x-2">
              <button onClick={() => handleEditClick(item)} className="text-indigo-600 hover:text-indigo-900 text-xs font-medium">Edit</button>
              {item.status !== 'INACTIVE' ? (
                <button onClick={() => handleStatusChange(item, 'INACTIVE')} className="text-red-600 hover:text-red-900 text-xs font-medium">Deactivate</button>
              ) : (
                <button onClick={() => handleStatusChange(item, 'ACTIVE')} className="text-emerald-600 hover:text-emerald-900 text-xs font-medium">Activate</button>
              )}
            </div>
          )
        }
      ];

    case 'sections':
      return [
        { key: 'section_name', label: 'Section' },
        { key: 'department.name', label: 'Department' },
        { key: 'year', label: 'Year' },
        { key: 'semester', label: 'Semester' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status !== 'INACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{item.status || 'ACTIVE'}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            <div className="flex space-x-2">
              <button onClick={() => handleEditClick(item)} className="text-indigo-600 hover:text-indigo-900 text-xs font-medium">Edit</button>
              {item.status !== 'INACTIVE' ? (
                <button onClick={() => handleStatusChange(item, 'INACTIVE')} className="text-red-600 hover:text-red-900 text-xs font-medium">Deactivate</button>
              ) : (
                <button onClick={() => handleStatusChange(item, 'ACTIVE')} className="text-emerald-600 hover:text-emerald-900 text-xs font-medium">Activate</button>
              )}
            </div>
          )
        }
      ];

    case 'subjects':
      return [
        { key: 'subject_code', label: 'Code' },
        { key: 'subject_name', label: 'Subject Name' },
        { key: 'department.name', label: 'Department' },
        { key: 'semester', label: 'Semester' },
        { key: 'credits', label: 'Credits' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status !== 'INACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{item.status || 'ACTIVE'}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            <div className="flex space-x-2">
              <button onClick={() => handleEditClick(item)} className="text-indigo-600 hover:text-indigo-900 text-xs font-medium">Edit</button>
              {item.status !== 'INACTIVE' ? (
                <button onClick={() => handleStatusChange(item, 'INACTIVE')} className="text-red-600 hover:text-red-900 text-xs font-medium">Deactivate</button>
              ) : (
                <button onClick={() => handleStatusChange(item, 'ACTIVE')} className="text-emerald-600 hover:text-emerald-900 text-xs font-medium">Activate</button>
              )}
            </div>
          )
        }
      ];

    case 'classrooms':
      return [
        { key: 'classroom_name', label: 'Room' },
        { key: 'building', label: 'Building' },
        { key: 'latitude', label: 'Latitude' },
        { key: 'longitude', label: 'Longitude' },
        { key: 'allowed_radius', label: 'Allowed Radius (m)' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status !== 'INACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{item.status || 'ACTIVE'}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            <div className="flex space-x-2">
              <button onClick={() => handleEditClick(item)} className="text-indigo-600 hover:text-indigo-900 text-xs font-medium">Edit</button>
              {item.status !== 'INACTIVE' ? (
                <button onClick={() => handleStatusChange(item, 'INACTIVE')} className="text-red-600 hover:text-red-900 text-xs font-medium">Deactivate</button>
              ) : (
                <button onClick={() => handleStatusChange(item, 'ACTIVE')} className="text-emerald-600 hover:text-emerald-900 text-xs font-medium">Activate</button>
              )}
            </div>
          )
        }
      ];

    case 'corrections':
      return [
        { key: 'student.name', label: 'Student' },
        { key: 'session.subject.subject_name', label: 'Subject' },
        { key: 'reason', label: 'Reason' },
        { key: 'requested_status', label: 'Requested Status' },
        {
          key: 'status', label: 'Status',
          render: (item: any) => (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              item.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
              item.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
              'bg-red-100 text-red-700'
            }`}>{item.status}</span>
          ),
        },
        {
          key: 'actions', label: 'Actions',
          render: (item: any) => (
            item.status === 'PENDING' ? (
              <div className="flex space-x-2">
                <button
                  onClick={() => handleCorrectionAction(item.id, 'approve')}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-medium"
                >
                  Approve
                </button>
                <button
                  onClick={() => handleCorrectionAction(item.id, 'reject')}
                  className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium"
                >
                  Reject
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-400">Processed</span>
            )
          )
        }
      ];

    default:
      return [{ key: 'id', label: 'ID' }];
  }
}
