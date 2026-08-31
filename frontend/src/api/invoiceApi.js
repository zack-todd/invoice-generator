import axios from 'axios';
import { notifications } from '@mantine/notifications';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use(config => {
  const userId = localStorage.getItem('userId') || 'user1';
  config.headers['X-User-Id'] = userId;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    const msg = err.response?.data?.error || err.message || 'Something went wrong';
    notifications.show({ title: 'Error', message: msg, color: 'red' });
    return Promise.reject(err);
  }
);

export const listInvoices = (params) => api.get('/invoices', { params }).then(r => r.data);
export const getInvoice = (id) => api.get(`/invoices/${id}`).then(r => r.data);
export const createInvoice = (data) => api.post('/invoices', data).then(r => r.data);
export const updateInvoice = (id, data) => api.put(`/invoices/${id}`, data).then(r => r.data);
export const sendInvoice = (id, data) => api.post(`/invoices/${id}/send`, data).then(r => r.data);
export const saveDraft = (data) => api.post('/drafts', data).then(r => r.data);
export const updateDraft = (id, data) => api.put(`/drafts/${id}`, data).then(r => r.data);
export const getUploadUrl = (contentType) => api.post('/upload-url', { contentType }).then(r => r.data);
export const exportCsv = () => window.open('/api/invoices/export/csv', '_blank');
