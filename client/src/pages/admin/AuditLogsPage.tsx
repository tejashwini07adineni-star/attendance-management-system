import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

export default function AuditLogsPage() {
  const [data, setData] = useState<{ logs: any[]; total: number }>({ logs: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    api.get<any>(`/audit-logs?page=${page}&limit=30`)
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Audit Logs</h1>
        <p className="text-slate-500 text-sm">{data.total} total entries</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left py-3 px-4 text-slate-500 font-medium text-xs">Action</th>
                  <th className="text-left py-3 px-4 text-slate-500 font-medium text-xs">User</th>
                  <th className="text-left py-3 px-4 text-slate-500 font-medium text-xs">Entity</th>
                  <th className="text-left py-3 px-4 text-slate-500 font-medium text-xs">IP Address</th>
                  <th className="text-left py-3 px-4 text-slate-500 font-medium text-xs">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((log: any) => (
                  <tr key={log.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        log.action.includes('CREATED') || log.action.includes('MARKED') ? 'bg-emerald-100 text-emerald-700' :
                        log.action.includes('REJECTED') || log.action.includes('FAILED') ? 'bg-red-100 text-red-700' :
                        log.action.includes('LOGIN') ? 'bg-blue-100 text-blue-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.user?.username || '-'}</td>
                    <td className="py-3 px-4 text-slate-500">{log.entity_type}</td>
                    <td className="py-3 px-4 text-slate-500 text-xs">{log.ip_address || '-'}</td>
                    <td className="py-3 px-4 text-slate-500 text-xs">{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg disabled:opacity-50 hover:bg-slate-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">Page {page}</span>
          <button
            onClick={() => setPage(p => p + 1)}
            disabled={data.logs.length < 30}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg disabled:opacity-50 hover:bg-slate-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
