import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { authAPI, medicationAPI, appointmentAPI, labAPI, usersAPI } from '../utils/api';
import Navbar from '../components/common/Navbar';
import logoImg from '../assets/Logo[1].png';

const Profile = () => {
  const { user, updateUser, logout } = useAuth();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    address: {
      street: '',
      city: '',
      state: '',
      zipCode: '',
    },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [activeSidebarItem, setActiveSidebarItem] = useState('profile');
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Appointment history state
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentSearchQuery, setAppointmentSearchQuery] = useState('');
  const [appointmentFilter, setAppointmentFilter] = useState('all');

  // Pharmacy medication management state (for pharmacist manager)
  const [medications, setMedications] = useState([]);
  const [showMedicationModal, setShowMedicationModal] = useState(false);
  const [editingMedication, setEditingMedication] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [medicationData, setMedicationData] = useState({
    name: '',
    genericName: '',
    category: '',
    dosage: '',
    form: '',
    quantity: 0,
    batchNumber: '',
    expiryDate: '',
    manufacturer: '',
    description: '',
    price: 0,
    reorderLevel: 20,
  });

  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
        dateOfBirth: user.dateOfBirth ? user.dateOfBirth.split('T')[0] : '',
        gender: user.gender || '',
        address: {
          street: user.address?.street || '',
          city: user.address?.city || '',
          state: user.address?.state || '',
          zipCode: user.address?.zipCode || '',
        },
      });
    }
  }, [user]);

  // Separate useEffect for fetching data based on active sidebar item
  useEffect(() => {
    if (!user) {
      console.log('No user found, skipping data fetch');
      return;
    }
    
    console.log('Active sidebar item changed:', activeSidebarItem, 'User role:', user.role);
    
    // If user is a pharmacist manager and medication stock tab is active, fetch medications
    if (user.role === 'pharmacist_manager' && activeSidebarItem === 'medication-stock') {
      console.log('Fetching medications for pharmacist manager');
      fetchMedications();
    }

    // If booking history tab is active, fetch appointments and doctors
    if (activeSidebarItem === 'booking-history') {
      console.log('Booking history tab active, fetching appointments and doctors');
      if (user.role === 'user') {
        fetchAppointments();
        fetchDoctors();
      } else {
        console.log('User is not a regular user, cannot view booking history');
      }
    }
  }, [activeSidebarItem, user]);

  // Fetch appointments and doctors when user logs in (regardless of active tab)
  useEffect(() => {
    if (user && user.role === 'user') {
      fetchDoctors(); // Always fetch doctors for users
      // If we're already on booking history tab, appointments will be fetched by the above useEffect
      // Otherwise, we can optionally pre-fetch them for better UX
    }
  }, [user]);

  // Listen for auth changes (login, refresh, etc.)
  useEffect(() => {
    const handleAuthChange = (event) => {
      console.log('Auth change event received in Profile:', event.detail);
      if (event.detail?.action === 'login' || event.detail?.action === 'refresh') {
        // Re-fetch data when user logs in or data is refreshed
        if (user && user.role === 'user') {
          fetchDoctors();
          if (activeSidebarItem === 'booking-history') {
            fetchAppointments();
          }
        }
      }
    };

    window.addEventListener('authChange', handleAuthChange);

    // Cleanup event listener
    return () => {
      window.removeEventListener('authChange', handleAuthChange);
    };
  }, [user, activeSidebarItem]);

  // Function to fetch appointments
  const fetchAppointments = async () => {
    try {
      setAppointmentsLoading(true);
      setError(''); // Clear any previous errors
      console.log('Fetching appointments for user:', user?.id);
      
      const response = await appointmentAPI.getAppointments();
      console.log('Appointments response:', response.data);
      
      const appointmentsData = response.data || [];
      setAppointments(appointmentsData);
      
      console.log('Set appointments:', appointmentsData.length, 'appointments');
      
      if (appointmentsData.length === 0) {
        console.log('No appointments found for user');
      }
    } catch (err) {
      console.error('Error fetching appointments:', err);
      const errorMessage = err.response?.data?.message || 'Failed to fetch your appointment history';
      setError(errorMessage);
      console.error('Appointment fetch error:', errorMessage);
      // Set empty array on error to show empty state
      setAppointments([]);
    } finally {
      setAppointmentsLoading(false);
    }
  };

  // Function to fetch doctors
  const fetchDoctors = async () => {
    try {
      console.log('Fetching doctors...');
      const response = await usersAPI.getDoctors();
      const doctorsData = response.data || [];
      setDoctors(doctorsData);
      console.log('Set doctors:', doctorsData.length, 'doctors');
    } catch (err) {
      console.error('Error fetching doctors:', err);
      console.error('Doctor fetch error:', err.response?.data?.message || err.message);
      // Set empty array on error
      setDoctors([]);
    }
  };

  // Function to fetch medications
  const fetchMedications = async () => {
    try {
      setLoading(true);
      const response = await medicationAPI.getMedications();
      setMedications(response.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch medications');
    } finally {
      setLoading(false);
    }
  };

  // Function to handle medication form submission (create/update)
  const handleMedicationSubmit = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Validate required fields
      if (!medicationData.name || !medicationData.category || !medicationData.form || 
          !medicationData.quantity || !medicationData.price || !medicationData.expiryDate) {
        setError('Please fill all required fields');
        setLoading(false);
        return;
      }
      
      if (editingMedication) {
        // Update existing medication
        await medicationAPI.updateMedication(editingMedication._id, medicationData);
        setSuccess('Medication updated successfully');
      } else {
        // Create new medication
        await medicationAPI.createMedication(medicationData);
        setSuccess('Medication added successfully');
      }
      
      // Refresh medications list
      fetchMedications();
      
      // Close modal
      setShowMedicationModal(false);
      
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save medication');
    } finally {
      setLoading(false);
    }
  };

  // Function to handle medication deletion
  const handleDeleteMedication = async (id) => {
    if (!window.confirm('Are you sure you want to delete this medication? This action cannot be undone.')) {
      return;
    }
    
    try {
      setLoading(true);
      await medicationAPI.deleteMedication(id);
      
      // Remove from medications list
      setMedications(medications.filter(med => med._id !== id));
      
      setSuccess('Medication deleted successfully');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete medication');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.startsWith('address.')) {
      const addressField = name.split('.')[1];
      setFormData({
        ...formData,
        address: {
          ...formData.address,
          [addressField]: value,
        },
      });
    } else {
      setFormData({
        ...formData,
        [name]: value,
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await authAPI.updateProfile(formData);
      updateUser(response.data);
      setSuccess('Profile updated successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData({
      ...passwordData,
      [name]: value
    });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('New passwords do not match');
      setLoading(false);
      return;
    }

    try {
      await authAPI.updatePassword(passwordData);
      setSuccess('Password updated successfully!');
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setLoading(true);
      await authAPI.deleteProfile();
      logout();
      // Redirect will happen automatically through logout
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete account');
      setLoading(false);
    }
  };

  // Helper functions for appointments
  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const getDoctorName = (doctorId) => {
    const doctor = doctors.find((doc) => doc._id === doctorId);
    return doctor ? `Dr. ${doctor.firstName} ${doctor.lastName}` : 'Unknown Doctor';
  };

  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) {
      return;
    }
    
    try {
      setLoading(true);
      await appointmentAPI.cancelAppointment(appointmentId);
      // Update the appointments list
      setAppointments(
        appointments.map((apt) =>
          apt._id === appointmentId ? { ...apt, status: 'cancelled' } : apt
        )
      );
      setSuccess('Appointment cancelled successfully');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel appointment');
    } finally {
      setLoading(false);
    }
  };



  // Render sidebar content based on active item
  const renderSidebarContent = () => {
    switch (activeSidebarItem) {
      case 'profile':
        return (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Enhanced Basic Information */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 mb-8">
              <div className="flex items-center mb-6">
                <div className="bg-blue-100 p-3 rounded-lg mr-4">
                  <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-900">Basic Information</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="firstName" className="block text-sm font-semibold text-gray-700 mb-2">
                    First Name
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    id="firstName"
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 bg-white shadow-sm"
                    value={formData.firstName}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="lastName" className="block text-sm font-semibold text-gray-700 mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    id="lastName"
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 bg-white shadow-sm"
                    value={formData.lastName}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>

            {/* Enhanced Contact Information */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 mb-8">
              <div className="flex items-center mb-6">
                <div className="bg-green-100 p-3 rounded-lg mr-4">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-900">Contact Information</h3>
              </div>
              <div className="space-y-6">
                <div>
                  <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      name="email"
                      id="email"
                      disabled
                      className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-xl bg-gray-50 text-gray-500 cursor-not-allowed shadow-sm"
                      value={user?.email || ''}
                    />
                    <svg className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                    </svg>
                  </div>
                  <p className="mt-2 text-xs text-gray-500 flex items-center">
                    <svg className="h-3 w-3 text-gray-400 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    Email cannot be changed for security reasons
                  </p>
                </div>
                
                <div>
                  <label htmlFor="phone" className="block text-sm font-semibold text-gray-700 mb-2">
                    Phone Number
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      name="phone"
                      id="phone"
                      required
                      className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-300 bg-white shadow-sm"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Enter your phone number"
                    />
                    <svg className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Personal Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Personal Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dateOfBirth" className="block text-sm font-medium text-gray-700">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    name="dateOfBirth"
                    id="dateOfBirth"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    value={formData.dateOfBirth}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="gender" className="block text-sm font-medium text-gray-700">
                    Gender
                  </label>
                  <select
                    name="gender"
                    id="gender"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    value={formData.gender}
                    onChange={handleChange}
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Address */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Address</h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="address.street" className="block text-sm font-medium text-gray-700">
                    Street Address
                  </label>
                  <input
                    type="text"
                    name="address.street"
                    id="address.street"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    value={formData.address.street}
                    onChange={handleChange}
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="address.city" className="block text-sm font-medium text-gray-700">
                      City
                    </label>
                    <input
                      type="text"
                      name="address.city"
                      id="address.city"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                      value={formData.address.city}
                      onChange={handleChange}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="address.state" className="block text-sm font-medium text-gray-700">
                      State
                    </label>
                    <input
                      type="text"
                      name="address.state"
                      id="address.state"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                      value={formData.address.state}
                      onChange={handleChange}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="address.zipCode" className="block text-sm font-medium text-gray-700">
                      ZIP Code
                    </label>
                    <input
                      type="text"
                      name="address.zipCode"
                      id="address.zipCode"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                      value={formData.address.zipCode}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Account Information */}
            {user?.role !== 'user' && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Account Information</h3>
                <div className="bg-gray-50 rounded-lg p-4">
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm font-medium text-gray-500">Role</dt>
                      <dd className="mt-1 text-sm text-gray-900 capitalize">{user?.role?.replace('_', ' ')}</dd>
                    </div>
                    {user?.employeeId && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500">Employee ID</dt>
                        <dd className="mt-1 text-sm text-gray-900">{user.employeeId}</dd>
                      </div>
                    )}
                    {user?.department && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500">Department</dt>
                        <dd className="mt-1 text-sm text-gray-900">{user.department}</dd>
                      </div>
                    )}
                    {user?.specialization && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500">Specialization</dt>
                        <dd className="mt-1 text-sm text-gray-900">{user.specialization}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            )}

            {/* Enhanced Action Buttons */}
            <div className="flex justify-center mt-8">
              <button
                type="submit"
                disabled={loading}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-8 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center gap-3"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Updating Profile...
                  </>
                ) : (
                  <>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    Update Profile
                  </>
                )}
              </button>
            </div>
          </form>
        );
      case 'security':
        return (
          <div className="space-y-6">
            <h3 className="text-lg font-medium text-gray-900">Security Settings</h3>
            
            <form onSubmit={handlePasswordSubmit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700">
                    Current Password
                  </label>
                  <input
                    type="password"
                    name="currentPassword"
                    id="currentPassword"
                    required
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    value={passwordData.currentPassword}
                    onChange={handlePasswordChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700">
                    New Password
                  </label>
                  <input
                    type="password"
                    name="newPassword"
                    id="newPassword"
                    required
                    minLength="6"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    value={passwordData.newPassword}
                    onChange={handlePasswordChange}
                  />
                  {passwordData.newPassword && passwordData.newPassword.length < 6 && (
                    <p className="mt-1 text-xs text-red-500">Password must be at least 6 characters</p>
                  )}
                </div>
                
                <div>
                  <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    id="confirmPassword"
                    required
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordChange}
                  />
                  {passwordData.confirmPassword && passwordData.newPassword !== passwordData.confirmPassword && (
                    <p className="mt-1 text-xs text-red-500">Passwords do not match</p>
                  )}
                </div>
              </div>
              
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Updating...' : 'Change Password'}
                </button>
              </div>
            </form>
            
            <div className="pt-8 border-t border-gray-200">
              <h4 className="text-md font-medium text-gray-900 mb-4">Danger Zone</h4>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                disabled={user?.role === 'admin'}
                className="px-4 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
              >
                Delete Account
              </button>
              {user?.role === 'admin' && (
                <p className="mt-2 text-xs text-gray-500">Admin accounts cannot be deleted.</p>
              )}
            </div>
          </div>
        );
      case 'notifications':
        return (
          <div className="space-y-6">
            <h3 className="text-lg font-medium text-gray-900">Notification Settings</h3>
            <p className="text-sm text-gray-500">Configure how you receive notifications from our system.</p>
            
            <div className="space-y-4">
              <div className="flex items-start">
                <div className="flex items-center h-5">
                  <input
                    id="email_notifications"
                    name="email_notifications"
                    type="checkbox"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                </div>
                <div className="ml-3">
                  <label htmlFor="email_notifications" className="text-sm font-medium text-gray-700">
                    Email Notifications
                  </label>
                  <p className="text-xs text-gray-500">Receive email notifications about your appointments, test results and more.</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="flex items-center h-5">
                  <input
                    id="sms_notifications"
                    name="sms_notifications"
                    type="checkbox"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                </div>
                <div className="ml-3">
                  <label htmlFor="sms_notifications" className="text-sm font-medium text-gray-700">
                    SMS Notifications
                  </label>
                  <p className="text-xs text-gray-500">Receive SMS reminders about your upcoming appointments.</p>
                </div>
              </div>
              
              <div className="pt-4">
                <p className="text-sm text-gray-600">Notification preferences coming soon!</p>
              </div>
            </div>
          </div>
        );
      case 'privacy':
        return (
          <div className="space-y-6">
            <h3 className="text-lg font-medium text-gray-900">Privacy Settings</h3>
            <p className="text-sm text-gray-500">Manage your privacy preferences and data sharing options.</p>
            
            <div className="space-y-4">
              <div className="flex items-start">
                <div className="flex items-center h-5">
                  <input
                    id="data_sharing"
                    name="data_sharing"
                    type="checkbox"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                </div>
                <div className="ml-3">
                  <label htmlFor="data_sharing" className="text-sm font-medium text-gray-700">
                    Data Sharing for Research
                  </label>
                  <p className="text-xs text-gray-500">
                    Allow your anonymized medical data to be used for healthcare research purposes.
                  </p>
                </div>
              </div>
              
              <div className="pt-4">
                <p className="text-sm text-gray-600">Privacy settings coming soon!</p>
              </div>
            </div>
          </div>
        );
      case 'medication-stock':
        return (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">Medication Stock Management</h3>
              <button
                onClick={() => {
                  setEditingMedication(null);
                  setMedicationData({
                    name: '',
                    genericName: '',
                    category: '',
                    dosage: '',
                    form: '',
                    quantity: 0,
                    batchNumber: '',
                    expiryDate: '',
                    manufacturer: '',
                    description: '',
                    price: 0,
                    reorderLevel: 20,
                  });
                  setShowMedicationModal(true);
                }}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700"
              >
                <svg className="-ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Medication
              </button>
            </div>
            
            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
              <div className="px-4 py-5 border-b border-gray-200 sm:px-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-base font-medium text-gray-900">Medication Inventory</h2>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search medications..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <div className="absolute left-3 top-2 text-gray-400">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Category
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Stock
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Price
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Expiry
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {loading ? (
                      <tr>
                        <td colSpan="6" className="px-6 py-4 text-center text-sm text-gray-500">
                          Loading medications...
                        </td>
                      </tr>
                    ) : medications.length > 0 ? (
                      medications
                        .filter(med => 
                          med.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          med.genericName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          med.category.toLowerCase().includes(searchTerm.toLowerCase())
                        )
                        .map((medication) => (
                          <tr key={medication._id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <div className="flex-shrink-0 h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-700">
                                  {medication.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="ml-4">
                                  <div className="text-sm font-medium text-gray-900">{medication.name}</div>
                                  <div className="text-sm text-gray-500">{medication.genericName}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {medication.category}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">{medication.quantity}</div>
                              <div className="text-xs text-gray-500">
                                {medication.quantity <= medication.reorderLevel ? (
                                  <span className="text-red-600">Low Stock</span>
                                ) : null}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              ${Number(medication.price).toFixed(2)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                new Date(medication.expiryDate) < new Date() 
                                  ? 'bg-red-100 text-red-800' 
                                  : new Date(medication.expiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-green-100 text-green-800'
                              }`}>
                                {new Date(medication.expiryDate).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <button
                                onClick={() => {
                                  setEditingMedication(medication);
                                  setMedicationData({
                                    name: medication.name,
                                    genericName: medication.genericName,
                                    category: medication.category,
                                    dosage: medication.dosage,
                                    form: medication.form,
                                    quantity: medication.quantity,
                                    batchNumber: medication.batchNumber,
                                    expiryDate: medication.expiryDate ? new Date(medication.expiryDate).toISOString().split('T')[0] : '',
                                    manufacturer: medication.manufacturer,
                                    description: medication.description,
                                    price: medication.price,
                                    reorderLevel: medication.reorderLevel,
                                  });
                                  setShowMedicationModal(true);
                                }}
                                className="text-indigo-600 hover:text-indigo-900 mr-4"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteMedication(medication._id)}
                                className="text-red-600 hover:text-red-900"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="px-6 py-4 text-center text-sm text-gray-500">
                          No medications found. Click "Add Medication" to add stock.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              
              <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 sm:px-6">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-gray-700">
                    <span className="font-medium">{medications.length}</span> medications in inventory
                  </div>
                  {/* Pagination could go here if needed */}
                </div>
              </div>
            </div>
            
            {/* Medication Stats Cards */}
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Medications</dt>
                        <dd>
                          <div className="text-lg font-medium text-gray-900">{medications.length}</div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-red-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Low Stock Items</dt>
                        <dd>
                          <div className="text-lg font-medium text-gray-900">
                            {medications.filter(med => med.quantity <= med.reorderLevel).length}
                          </div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-yellow-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Expiring Soon</dt>
                        <dd>
                          <div className="text-lg font-medium text-gray-900">
                            {medications.filter(med => 
                              new Date(med.expiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) && 
                              new Date(med.expiryDate) > new Date()
                            ).length}
                          </div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Stock Value</dt>
                        <dd>
                          <div className="text-lg font-medium text-gray-900">
                            ${medications.reduce((sum, med) => sum + (med.price * med.quantity), 0).toFixed(2)}
                          </div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Medication Modal */}
            {showMedicationModal && (
              <div className="fixed inset-0 z-10 overflow-y-auto">
                <div className="flex min-h-screen items-center justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
                  <div className="fixed inset-0 transition-opacity" aria-hidden="true">
                    <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
                  </div>
                  
                  <span className="hidden sm:inline-block sm:h-screen sm:align-middle" aria-hidden="true">&#8203;</span>
                  
                  <div className="inline-block transform overflow-hidden rounded-lg bg-white text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:align-middle">
                    <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                      <div className="sm:flex sm:items-start">
                        <div className="mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-green-100 sm:mx-0 sm:h-10 sm:w-10">
                          <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                          <h3 className="text-lg font-medium leading-6 text-gray-900">
                            {editingMedication ? 'Edit Medication' : 'Add New Medication'}
                          </h3>
                          <div className="mt-4">
                            <form className="space-y-4">
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                  <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                                    Medication Name *
                                  </label>
                                  <input
                                    type="text"
                                    name="name"
                                    id="name"
                                    required
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.name}
                                    onChange={(e) => setMedicationData({...medicationData, name: e.target.value})}
                                  />
                                </div>
                                <div>
                                  <label htmlFor="genericName" className="block text-sm font-medium text-gray-700">
                                    Generic Name
                                  </label>
                                  <input
                                    type="text"
                                    name="genericName"
                                    id="genericName"
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.genericName}
                                    onChange={(e) => setMedicationData({...medicationData, genericName: e.target.value})}
                                  />
                                </div>
                              </div>
                              
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                  <label htmlFor="category" className="block text-sm font-medium text-gray-700">
                                    Category *
                                  </label>
                                  <select
                                    id="category"
                                    name="category"
                                    required
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.category}
                                    onChange={(e) => setMedicationData({...medicationData, category: e.target.value})}
                                  >
                                    <option value="">Select Category</option>
                                    <option value="Antibiotics">Antibiotics</option>
                                    <option value="Analgesics">Analgesics</option>
                                    <option value="Antivirals">Antivirals</option>
                                    <option value="Antidepressants">Antidepressants</option>
                                    <option value="Antihypertensives">Antihypertensives</option>
                                    <option value="Antidiabetics">Antidiabetics</option>
                                    <option value="Antihistamines">Antihistamines</option>
                                    <option value="Corticosteroids">Corticosteroids</option>
                                    <option value="Supplements">Supplements</option>
                                    <option value="Other">Other</option>
                                  </select>
                                </div>
                                <div>
                                  <label htmlFor="form" className="block text-sm font-medium text-gray-700">
                                    Form *
                                  </label>
                                  <select
                                    id="form"
                                    name="form"
                                    required
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.form}
                                    onChange={(e) => setMedicationData({...medicationData, form: e.target.value})}
                                  >
                                    <option value="">Select Form</option>
                                    <option value="Tablet">Tablet</option>
                                    <option value="Capsule">Capsule</option>
                                    <option value="Syrup">Syrup</option>
                                    <option value="Injection">Injection</option>
                                    <option value="Cream">Cream</option>
                                    <option value="Ointment">Ointment</option>
                                    <option value="Drops">Drops</option>
                                    <option value="Inhaler">Inhaler</option>
                                    <option value="Patch">Patch</option>
                                    <option value="Powder">Powder</option>
                                    <option value="Other">Other</option>
                                  </select>
                                </div>
                              </div>
                              
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                  <label htmlFor="dosage" className="block text-sm font-medium text-gray-700">
                                    Dosage (e.g., 500mg)
                                  </label>
                                  <input
                                    type="text"
                                    name="dosage"
                                    id="dosage"
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.dosage}
                                    onChange={(e) => setMedicationData({...medicationData, dosage: e.target.value})}
                                  />
                                </div>
                                <div>
                                  <label htmlFor="manufacturer" className="block text-sm font-medium text-gray-700">
                                    Manufacturer
                                  </label>
                                  <input
                                    type="text"
                                    name="manufacturer"
                                    id="manufacturer"
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.manufacturer}
                                    onChange={(e) => setMedicationData({...medicationData, manufacturer: e.target.value})}
                                  />
                                </div>
                              </div>
                              
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                  <label htmlFor="quantity" className="block text-sm font-medium text-gray-700">
                                    Quantity *
                                  </label>
                                  <input
                                    type="number"
                                    name="quantity"
                                    id="quantity"
                                    min="0"
                                    required
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.quantity}
                                    onChange={(e) => setMedicationData({...medicationData, quantity: parseInt(e.target.value) || 0})}
                                  />
                                </div>
                                <div>
                                  <label htmlFor="reorderLevel" className="block text-sm font-medium text-gray-700">
                                    Reorder Level
                                  </label>
                                  <input
                                    type="number"
                                    name="reorderLevel"
                                    id="reorderLevel"
                                    min="0"
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.reorderLevel}
                                    onChange={(e) => setMedicationData({...medicationData, reorderLevel: parseInt(e.target.value) || 0})}
                                  />
                                </div>
                              </div>
                              
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                  <label htmlFor="price" className="block text-sm font-medium text-gray-700">
                                    Price ($) *
                                  </label>
                                  <input
                                    type="number"
                                    name="price"
                                    id="price"
                                    min="0"
                                    step="0.01"
                                    required
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.price}
                                    onChange={(e) => setMedicationData({...medicationData, price: parseFloat(e.target.value) || 0})}
                                  />
                                </div>
                                <div>
                                  <label htmlFor="batchNumber" className="block text-sm font-medium text-gray-700">
                                    Batch Number
                                  </label>
                                  <input
                                    type="text"
                                    name="batchNumber"
                                    id="batchNumber"
                                    className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                    value={medicationData.batchNumber}
                                    onChange={(e) => setMedicationData({...medicationData, batchNumber: e.target.value})}
                                  />
                                </div>
                              </div>
                              
                              <div>
                                <label htmlFor="expiryDate" className="block text-sm font-medium text-gray-700">
                                  Expiry Date *
                                </label>
                                <input
                                  type="date"
                                  name="expiryDate"
                                  id="expiryDate"
                                  required
                                  className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                  value={medicationData.expiryDate}
                                  onChange={(e) => setMedicationData({...medicationData, expiryDate: e.target.value})}
                                />
                              </div>
                              
                              <div>
                                <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                                  Description
                                </label>
                                <textarea
                                  name="description"
                                  id="description"
                                  rows="3"
                                  className="mt-1 block w-full rounded-md border border-gray-300 py-2 px-3 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 sm:text-sm"
                                  value={medicationData.description}
                                  onChange={(e) => setMedicationData({...medicationData, description: e.target.value})}
                                ></textarea>
                              </div>
                            </form>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                      <button
                        type="button"
                        className="inline-flex w-full justify-center rounded-md border border-transparent bg-primary-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                        onClick={handleMedicationSubmit}
                      >
                        {editingMedication ? 'Update' : 'Add'}
                      </button>
                      <button
                        type="button"
                        className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                        onClick={() => setShowMedicationModal(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      case 'booking-history':
        const filteredAppointments = appointments.filter(apt => {
          if (appointmentFilter === 'all') return true;
          return apt.status === appointmentFilter;
        }).filter(apt => {
          if (!appointmentSearchQuery.trim()) return true;
          const doctorName = getDoctorName(apt.doctor).toLowerCase();
          const reason = apt.reasonForVisit?.toLowerCase() || '';
          const status = apt.status?.toLowerCase() || '';
          const searchTerm = appointmentSearchQuery.toLowerCase();
          return doctorName.includes(searchTerm) || 
                 reason.includes(searchTerm) || 
                 status.includes(searchTerm);
        });

        return (
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-green-100 p-3 rounded-lg">
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900">Your Booking History</h3>
                <p className="text-sm text-gray-600">
                  Total: {appointments.length} appointments | Filtered: {filteredAppointments.length} | Doctors: {doctors.length}
                </p>
              </div>
            </div>
            
            {/* Search Bar */}
            <div className="mb-6">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search appointments by doctor, reason, or status..."
                  value={appointmentSearchQuery}
                  onChange={(e) => setAppointmentSearchQuery(e.target.value)}
                  className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-300 bg-white shadow-sm"
                />
                <svg className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Filter Buttons */}
            <div className="flex flex-wrap gap-2 mb-6">
              {['all', 'scheduled', 'completed', 'cancelled'].map((filter) => (
                <button
                  key={filter}
                  onClick={() => setAppointmentFilter(filter)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-300 ${
                    appointmentFilter === filter
                      ? 'bg-green-500 text-white shadow-lg transform scale-105'
                      : 'bg-gray-100 text-gray-700 hover:bg-green-100 hover:text-green-700 hover:transform hover:scale-105'
                  }`}
                >
                  {filter === 'all' ? 'All Appointments' : filter.charAt(0).toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>

            {/* Error Display */}
            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-center justify-between">
                <span>{error}</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setError('');
                      fetchAppointments();
                    }}
                    className="text-red-600 hover:text-red-800 font-medium text-sm"
                  >
                    Retry
                  </button>
                  <button
                    onClick={() => setError('')}
                    className="text-red-500 hover:text-red-700 font-bold text-lg"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {/* Appointments List */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              {appointmentsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                  <span className="ml-3 text-gray-600">Loading appointments...</span>
                </div>
              ) : filteredAppointments.length > 0 ? (
                <div className="divide-y divide-gray-100">
                  {filteredAppointments.map((appointment, index) => (
                    <div key={appointment._id} className={`p-6 hover:bg-gray-50 transition-all duration-300 animate-slide-up`} style={{animationDelay: `${index * 50}ms`}}>
                      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center">
                        <div className="flex items-start space-x-4 mb-4 lg:mb-0">
                          <div className={`flex-shrink-0 h-12 w-12 rounded-full flex items-center justify-center ${
                            appointment.status === 'scheduled' ? 'bg-green-100' :
                            appointment.status === 'completed' ? 'bg-blue-100' :
                            appointment.status === 'cancelled' ? 'bg-red-100' :
                            'bg-gray-100'
                          }`}>
                            <svg className={`h-6 w-6 ${
                              appointment.status === 'scheduled' ? 'text-green-600' :
                              appointment.status === 'completed' ? 'text-blue-600' :
                              appointment.status === 'cancelled' ? 'text-red-600' :
                              'text-gray-600'
                            }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="text-lg font-semibold text-gray-900">
                                {getDoctorName(appointment.doctor)}
                              </h3>
                              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                appointment.status === 'scheduled' ? 'bg-green-100 text-green-700' :
                                appointment.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                                appointment.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-2">
                              <div className="flex items-center gap-1">
                                <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span>{formatDate(appointment.date)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>{appointment.timeSlot?.startTime} - {appointment.timeSlot?.endTime}</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm text-gray-700">
                                <span className="font-medium text-gray-900">Reason:</span> {appointment.reasonForVisit}
                              </p>
                              {appointment.notes && (
                                <p className="text-sm text-gray-700">
                                  <span className="font-medium text-gray-900">Notes:</span> {appointment.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-3">
                          {appointment.status === 'scheduled' && (
                            <button
                              onClick={() => handleCancelAppointment(appointment._id)}
                              className="px-4 py-2 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors duration-200 text-sm font-medium"
                              disabled={loading}
                            >
                              {loading ? 'Cancelling...' : 'Cancel'}
                            </button>
                          )}
                          {appointment.status === 'completed' && (
                            <button className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors duration-200 text-sm font-medium">
                              View Report
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16">
                  <div className="bg-gray-100 rounded-full p-6 mx-auto w-fit mb-4">
                    <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {appointmentSearchQuery ? 'No appointments match your search' : 'No appointments found'}
                  </h3>
                  <p className="text-gray-600 mb-6">
                    {appointmentSearchQuery ? 'Try adjusting your search terms' : 'Schedule your first appointment to get started'}
                  </p>
                  {!appointmentSearchQuery && (
                    <button
                      onClick={() => window.location.href = '/dashboard'}
                      className="bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white font-semibold py-3 px-6 rounded-lg shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300"
                    >
                      Go to Dashboard to Book
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quick Stats */}
            {appointments.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-8">
                <div className="bg-gradient-to-br from-green-50 to-emerald-100 p-4 rounded-xl border border-green-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-green-600 text-sm font-medium">Total Appointments</p>
                      <p className="text-2xl font-bold text-green-700">{appointments.length}</p>
                    </div>
                    <div className="bg-green-200 p-2 rounded-lg">
                      <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-blue-50 to-cyan-100 p-4 rounded-xl border border-blue-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-blue-600 text-sm font-medium">Completed</p>
                      <p className="text-2xl font-bold text-blue-700">{appointments.filter(apt => apt.status === 'completed').length}</p>
                    </div>
                    <div className="bg-blue-200 p-2 rounded-lg">
                      <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-yellow-50 to-orange-100 p-4 rounded-xl border border-yellow-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-yellow-600 text-sm font-medium">Upcoming</p>
                      <p className="text-2xl font-bold text-yellow-700">{appointments.filter(apt => apt.status === 'scheduled').length}</p>
                    </div>
                    <div className="bg-yellow-200 p-2 rounded-lg">
                      <svg className="h-5 w-5 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-red-50 to-pink-100 p-4 rounded-xl border border-red-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-red-600 text-sm font-medium">Cancelled</p>
                      <p className="text-2xl font-bold text-red-700">{appointments.filter(apt => apt.status === 'cancelled').length}</p>
                    </div>
                    <div className="bg-red-200 p-2 rounded-lg">
                      <svg className="h-5 w-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Enhanced Profile Header */}
          <div className="bg-white shadow-xl rounded-2xl mb-8 overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-8">
              <div className="flex items-center">
                <div className="relative">
                  <div className="h-20 w-20 rounded-full bg-white bg-opacity-20 backdrop-blur-sm flex items-center justify-center ring-4 ring-white ring-opacity-30">
                    <span className="text-2xl font-bold text-white">
                      {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
                    </span>
                  </div>
                  <div className="absolute -bottom-1 -right-1 h-6 w-6 bg-green-400 rounded-full border-2 border-white flex items-center justify-center">
                    <svg className="h-3 w-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                </div>
                <div className="ml-6">
                  <h1 className="text-3xl font-bold text-white">
                    {user?.firstName} {user?.lastName}
                  </h1>
                  <p className="text-blue-100 text-lg">
                    {user?.email}
                  </p>
                  <div className="flex items-center mt-2">
                    <span className="px-3 py-1 bg-white bg-opacity-20 backdrop-blur-sm rounded-full text-sm font-medium text-white capitalize">
                      {user?.role?.replace('_', ' ')}
                    </span>
                    <span className="ml-3 text-blue-100 text-sm">
                      Member since {user?.createdAt ? new Date(user.createdAt).getFullYear() : new Date().getFullYear()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Profile Stats */}
            <div className="bg-white px-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <svg className="h-5 w-5 text-green-500 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm font-medium text-green-600">Profile Complete</span>
                  </div>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <svg className="h-5 w-5 text-blue-500 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span className="text-sm font-medium text-blue-600">Account Secured</span>
                  </div>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <svg className="h-5 w-5 text-purple-500 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span className="text-sm font-medium text-purple-600">All Systems Active</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col md:flex-row gap-5">
            {/* Enhanced Sidebar Navigation */}
            <aside className="w-full md:w-72 bg-white shadow-xl rounded-2xl overflow-hidden animate-slide-up">
              <div className="p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Account Settings</h2>
                <nav className="space-y-1">
                  <button
                    onClick={() => setActiveSidebarItem('profile')}
                    className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                      activeSidebarItem === 'profile'
                        ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105'
                        : 'text-gray-700 hover:bg-blue-50 hover:text-blue-600 hover:transform hover:scale-105'
                    }`}
                  >
                    <div className={`p-2 rounded-lg mr-3 ${
                      activeSidebarItem === 'profile' ? 'bg-white bg-opacity-20' : 'bg-blue-100'
                    }`}>
                      <svg className={`h-5 w-5 ${
                        activeSidebarItem === 'profile' ? 'text-white' : 'text-blue-600'
                      }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <span>Personal Information</span>
                  </button>
                  
                  <button
                    onClick={() => setActiveSidebarItem('security')}
                    className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                      activeSidebarItem === 'security'
                        ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105'
                        : 'text-gray-700 hover:bg-green-50 hover:text-green-600 hover:transform hover:scale-105'
                    }`}
                  >
                    <div className={`p-2 rounded-lg mr-3 ${
                      activeSidebarItem === 'security' ? 'bg-white bg-opacity-20' : 'bg-green-100'
                    }`}>
                      <svg className={`h-5 w-5 ${
                        activeSidebarItem === 'security' ? 'text-white' : 'text-green-600'
                      }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <span>Security</span>
                  </button>
                  
                  <button
                    onClick={() => setActiveSidebarItem('notifications')}
                    className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                      activeSidebarItem === 'notifications'
                        ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105'
                        : 'text-gray-700 hover:bg-yellow-50 hover:text-yellow-600 hover:transform hover:scale-105'
                    }`}
                  >
                    <div className={`p-2 rounded-lg mr-3 ${
                      activeSidebarItem === 'notifications' ? 'bg-white bg-opacity-20' : 'bg-yellow-100'
                    }`}>
                      <svg className={`h-5 w-5 ${
                        activeSidebarItem === 'notifications' ? 'text-white' : 'text-yellow-600'
                      }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                      </svg>
                    </div>
                    <span>Notifications</span>
                  </button>
                  
                  <button
                    onClick={() => setActiveSidebarItem('privacy')}
                    className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                      activeSidebarItem === 'privacy'
                        ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105'
                        : 'text-gray-700 hover:bg-purple-50 hover:text-purple-600 hover:transform hover:scale-105'
                    }`}
                  >
                    <div className={`p-2 rounded-lg mr-3 ${
                      activeSidebarItem === 'privacy' ? 'bg-white bg-opacity-20' : 'bg-purple-100'
                    }`}>
                      <svg className={`h-5 w-5 ${
                        activeSidebarItem === 'privacy' ? 'text-white' : 'text-purple-600'
                      }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <span>Privacy</span>
                  </button>

                  {/* Booking History (Only visible for regular users) */}
                  {user?.role === 'user' && (
                    <button
                      onClick={() => setActiveSidebarItem('booking-history')}
                      className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                        activeSidebarItem === 'booking-history'
                          ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105'
                          : 'text-gray-700 hover:bg-green-50 hover:text-green-600 hover:transform hover:scale-105'
                      }`}
                    >
                      <div className={`p-2 rounded-lg mr-3 ${
                        activeSidebarItem === 'booking-history' ? 'bg-white bg-opacity-20' : 'bg-green-100'
                      }`}>
                        <svg className={`h-5 w-5 ${
                          activeSidebarItem === 'booking-history' ? 'text-white' : 'text-green-600'
                        }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <span>Booking History</span>
                    </button>
                  )}
                  
                  {/* Pharmacy Stock Management (Only visible for pharmacist manager) */}
                  {user?.role === 'pharmacist_manager' && (
                    <button
                      onClick={() => setActiveSidebarItem('medication-stock')}
                      className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                        activeSidebarItem === 'medication-stock'
                          ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg transform scale-105'
                          : 'text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 hover:transform hover:scale-105'
                      }`}
                    >
                      <div className={`p-2 rounded-lg mr-3 ${
                        activeSidebarItem === 'medication-stock' ? 'bg-white bg-opacity-20' : 'bg-indigo-100'
                      }`}>
                        <svg className={`h-5 w-5 ${
                          activeSidebarItem === 'medication-stock' ? 'text-white' : 'text-indigo-600'
                        }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                        </svg>
                      </div>
                      <span>Medication Stock</span>
                    </button>
                  )}
                </nav>
                
                <div className="pt-6 mt-6 border-t border-gray-200">
                  <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">Support</div>
                  <button className="w-full flex items-center px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-blue-600 rounded-xl transition-all duration-300 hover:transform hover:scale-105">
                    <div className="p-2 rounded-lg mr-3 bg-gray-100">
                      <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <span>Help Center</span>
                  </button>
                </div>
              </div>
            </aside>
            
            {/* Enhanced Main Content */}
            <div className="flex-1 bg-white overflow-hidden shadow-xl rounded-2xl animate-slide-up">
              <div className="px-6 py-8 sm:p-8">
                {error && (
                  <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl animate-bounce-in">
                    <div className="flex items-center">
                      <svg className="h-5 w-5 text-red-500 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {error}
                    </div>
                  </div>
                )}

                {success && (
                  <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-6 py-4 rounded-xl animate-bounce-in">
                    <div className="flex items-center">
                      <svg className="h-5 w-5 text-green-500 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {success}
                    </div>
                  </div>
                )}
                
                <div className="animate-fade-in">
                  {renderSidebarContent()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mt-4">Delete Account</h3>
              <div className="mt-2 px-7 py-3">
                <p className="text-sm text-gray-500">
                  Are you sure you want to delete your account? This action cannot be undone.
                </p>
              </div>
              <div className="flex justify-center space-x-4 px-4 py-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="px-4 py-2 bg-gray-300 text-gray-800 text-base font-medium rounded-md shadow-sm hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={loading}
                  className="px-4 py-2 bg-red-600 text-white text-base font-medium rounded-md shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                >
                  {loading ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
