const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : 'https://attendance-management-system-jcxx.onrender.com/api');

function getUrl(endpoint: string): string {
  if (endpoint.startsWith('/api')) {
    const baseWithoutApi = API_BASE.replace(/\/api\/?$/, '');
    return `${baseWithoutApi}${endpoint}`;
  }
  return `${API_BASE}${endpoint}`;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(getUrl(endpoint), {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error('Unable to connect to the server. Please check your internet connection.');
  }

  let data: any = {};
  try {
    const text = await response.text();
    data = text ? JSON.parse(text) : {};
  } catch (err) {
    // If not JSON, leave as empty object
  }

  if (response.status === 401) {
    const isAuthEndpoint =
      endpoint.startsWith('/auth/login') ||
      endpoint.startsWith('/api/auth/login') ||
      endpoint.startsWith('/auth/register') ||
      endpoint.startsWith('/api/auth/register') ||
      endpoint.startsWith('/auth/forgot-password') ||
      endpoint.startsWith('/api/auth/forgot-password');
    if (!isAuthEndpoint) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      throw new Error('Session expired. Please log in again.');
    }
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || 'Request failed');
  }

  return data;
}

export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint),
  post: <T>(endpoint: string, body?: any) =>
    request<T>(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(endpoint: string, body?: any) =>
    request<T>(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(endpoint: string) =>
    request<T>(endpoint, { method: 'DELETE' }),
  download: async (endpoint: string, filename: string) => {
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(getUrl(endpoint), { headers });
    if (!response.ok) throw new Error('Failed to download file');
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
};

// WebSocket connection helper
export function createWebSocket(token: string): WebSocket {
  const wsUrl = (import.meta.env.VITE_WS_URL || 'ws://localhost:5000') + `/ws?token=${token}`;
  return new WebSocket(wsUrl);
}

