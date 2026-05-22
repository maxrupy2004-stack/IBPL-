// API communication layer
const API_BASE = 'http://localhost:5000/api';

const api = {
  async request(method, endpoint, data = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (data) opts.body = JSON.stringify(data);
    const res = await fetch(`${API_BASE}${endpoint}`, opts);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  },

  // Subjects
  getSubjects: () => api.request('GET', '/subjects'),
  createSubject: (data) => api.request('POST', '/subjects', data),
  updateSubject: (id, data) => api.request('PUT', `/subjects/${id}`, data),
  deleteSubject: (id) => api.request('DELETE', `/subjects/${id}`),

  // Tasks
  getTasks: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return api.request('GET', `/tasks${params ? '?' + params : ''}`);
  },
  createTask: (data) => api.request('POST', '/tasks', data),
  updateTask: (id, data) => api.request('PUT', `/tasks/${id}`, data),
  deleteTask: (id) => api.request('DELETE', `/tasks/${id}`),

  // Schedule
  getSchedule: () => api.request('GET', '/schedule'),
  createScheduleBlock: (data) => api.request('POST', '/schedule', data),
  deleteScheduleBlock: (id) => api.request('DELETE', `/schedule/${id}`),

  // Sessions
  getSessions: () => api.request('GET', '/sessions'),
  logSession: (data) => api.request('POST', '/sessions', data),

  // Stats
  getStats: () => api.request('GET', '/stats'),
};
