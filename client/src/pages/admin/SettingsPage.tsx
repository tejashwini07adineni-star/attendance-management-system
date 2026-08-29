import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { SystemConfig } from '../../types';

export default function SettingsPage() {
  const [configs, setConfigs] = useState<SystemConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get<SystemConfig[]>('/config')
      .then((data) => {
        setConfigs(data);
        const vals: Record<string, string> = {};
        data.forEach(c => { vals[c.key] = c.value; });
        setEditValues(vals);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const configUpdates = Object.entries(editValues).map(([key, value]) => ({ key, value }));
      await api.put('/config', { configs: configUpdates });
      setMessage('Settings saved successfully.');
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const configLabels: Record<string, string> = {
    otp_validity_seconds: 'OTP Validity (seconds)',
    session_duration_minutes: 'Session Duration (minutes)',
    default_geofence_radius: 'Default Geofence Radius (meters)',
    min_gps_accuracy: 'Minimum GPS Accuracy (meters)',
    late_threshold_minutes: 'Late Threshold (minutes)',
    min_attendance_percent: 'Minimum Attendance %',
    academic_year: 'Academic Year',
    semester: 'Semester',
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">System Settings</h1>
        <p className="text-slate-500 text-sm">Configure attendance system parameters</p>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${
          message.startsWith('Error') ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
        }`}>
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        {configs.map((cfg) => (
          <div key={cfg.key}>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {configLabels[cfg.key] || cfg.key}
            </label>
            {cfg.description && (
              <p className="text-xs text-slate-400 mb-1">{cfg.description}</p>
            )}
            <input
              type="text"
              value={editValues[cfg.key] || ''}
              onChange={(e) => setEditValues({ ...editValues, [cfg.key]: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
            />
          </div>
        ))}

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}
