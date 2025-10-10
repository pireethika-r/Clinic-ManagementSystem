import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Check if error is 401 and NOT from auth/me endpoint (which is used for token validation)
    if (error.response?.status === 401 && 
        !error.config.url.includes('/auth/me')) {
      // Only clear auth and redirect for other endpoints receiving 401
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      
      // Instead of immediate redirect, dispatch a custom event
      // This gives components a chance to save state or handle the transition
      const authEvent = new CustomEvent('authExpired');
      window.dispatchEvent(authEvent);
      
      // Delayed redirect to prevent abrupt UX
      setTimeout(() => {
        window.location.href = '/login';
      }, 500);
    }
    return Promise.reject(error);
  }
);

// Auth API functions
export const authAPI = {
  register: (userData) => api.post('/auth/register', userData),
  login: (credentials) => api.post('/auth/login', credentials),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (userData) => api.put('/auth/profile', userData),
  updatePassword: (passwordData) => api.put('/auth/password', passwordData),
  deleteProfile: () => api.delete('/auth/profile'),
};

// Admin API functions
export const adminAPI = {
  getOverview: () => api.get('/admin/overview'),
  getAllUsers: (params) => api.get('/admin/users', { params }),
  getUserById: (id) => api.get(`/admin/users/${id}`),
  createUser: (userData) => api.post('/admin/users', userData),
  updateUser: (id, userData) => api.put(`/admin/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  // Doctor Schedule Management
  getDoctorSchedules: (params) => api.get('/admin/schedules', { params }),
  getDoctorScheduleById: (id) => api.get(`/admin/schedules/${id}`),
  createDoctorSchedule: (scheduleData) => api.post('/admin/schedules', scheduleData),
  updateDoctorSchedule: (id, scheduleData) => api.put(`/admin/schedules/${id}`, scheduleData),
  deleteDoctorSchedule: (id) => api.delete(`/admin/schedules/${id}`),
  getDoctorAvailability: (doctorId) => api.get(`/admin/schedules/availability/${doctorId}`),
};

// Users API functions
export const usersAPI = {
  getProfile: () => api.get('/users/profile'),
  getDoctors: () => api.get('/users/doctors'),
  getDoctor: (id) => api.get(`/users/doctors/${id}`),
};

// Appointment API functions
export const appointmentAPI = {
  getAppointments: (params) => api.get('/appointments', { params }),
  getAppointment: (id) => api.get(`/appointments/${id}`),
  createAppointment: (appointmentData) => api.post('/appointments', appointmentData),
  updateAppointment: (id, appointmentData) => api.put(`/appointments/${id}`, appointmentData),
  cancelAppointment: (id) => api.put(`/appointments/${id}`, { status: 'cancelled' }),
  getDoctorAvailableSlots: (doctorId, date) => api.get(`/appointments/availability/${doctorId}`, { params: { date } }),
  // Queue management
  getQueue: (params) => api.get('/appointments/queue', { params }),
  addToQueue: (id) => api.put(`/appointments/${id}/queue/add`),
  removeFromQueue: (id) => api.put(`/appointments/${id}/queue/remove`),
  reorderQueue: (appointmentIds) => api.put('/appointments/queue/reorder', { appointmentIds }),
};

// Lab Test API functions
export const labAPI = {
  getLabTests: (params) => api.get('/lab-tests', { params }),
  getLabTest: (id) => api.get(`/lab-tests/${id}`),
  createLabTest: (labTestData) => api.post('/lab-tests', labTestData),
  updateLabTest: (id, labTestData) => api.put(`/lab-tests/${id}`, labTestData),
  cancelLabTest: (id) => api.put(`/lab-tests/${id}`, { status: 'cancelled' }),
  deleteLabTest: (id) => api.delete(`/lab-tests/${id}`), // Added delete function
  searchLabTests: (params) => api.get('/lab-tests/search', { params }),
  // Lab results management (for lab managers)
  submitLabResults: (id, resultsData) => api.post(`/lab-tests/${id}/results`, resultsData),
  updateLabResults: (id, resultsData) => api.put(`/lab-tests/${id}/results`, resultsData),
  deleteLabResults: (id) => api.delete(`/lab-tests/${id}/results`),
};

// Pharmacy Medication API functions
export const medicationAPI = {
  getMedications: (params) => api.get('/medications', { params }),
  getMedication: (id) => api.get(`/medications/${id}`),
  createMedication: (medicationData) => api.post('/medications', medicationData),
  updateMedication: (id, medicationData) => api.put(`/medications/${id}`, medicationData),
  deleteMedication: (id) => api.delete(`/medications/${id}`),
  updateMedicationStock: (id, stockData) => api.put(`/medications/${id}/stock`, stockData),
};

// Prescription API functions
export const prescriptionAPI = {
  getPrescriptions: (params) => api.get('/prescriptions', { params }),
  getPrescription: (id) => api.get(`/prescriptions/${id}`),
  createPrescription: (prescriptionData) => api.post('/prescriptions', prescriptionData),
  updatePrescription: (id, prescriptionData) => api.put(`/prescriptions/${id}`, prescriptionData),
  acceptPrescription: (id, processingNotes = '') => api.put(`/prescriptions/${id}/accept`, { processingNotes }),
  rejectPrescription: (id, rejectionReason, processingNotes = '') => api.put(`/prescriptions/${id}/reject`, { rejectionReason, processingNotes }),
  processPrescription: (id, processingNotes = '') => api.put(`/prescriptions/${id}/process`, { processingNotes }),
  deletePrescription: (id) => api.delete(`/prescriptions/${id}`),
  getPrescriptionsByPatient: (patientId) => api.get(`/prescriptions/patient/${patientId}`),
  getPrescriptionStats: (params) => api.get('/prescriptions/stats', { params }),
};

export default api;
