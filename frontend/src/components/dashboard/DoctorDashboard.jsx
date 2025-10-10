import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../common/Navbar';
import SearchBar from '../common/SearchBar';
import PatientDetailsModal from '../common/PatientDetailsModal';
import PrescriptionModal from '../common/PrescriptionModal';
import MedicationModal from '../common/MedicationModal';
import { appointmentAPI, prescriptionAPI, adminAPI, medicationAPI } from '../../utils/api';

const DoctorDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  
  // State management
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Modal states
  const [showPatientModal, setShowPatientModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showMedicationModal, setShowMedicationModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [selectedMedication, setSelectedMedication] = useState(null);
  
  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFilters, setSearchFilters] = useState({
    status: '',
    dateFrom: '',
    dateTo: ''
  });
  const [filteredAppointments, setFilteredAppointments] = useState([]);
  const [activeTab, setActiveTab] = useState('appointments');
  
  // Stats
  const [stats, setStats] = useState({
    todayAppointments: 0,
    totalPatients: 0,
    totalPrescriptions: 0,
    completedAppointments: 0,
    upcomingAppointments: 0
  });

  // Fetch initial data
  useEffect(() => {
    if (!user) return;
    fetchInitialData();
  }, [user]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      
      // Fetch doctor's appointments (API will automatically filter by doctor based on JWT)
      const appointmentsResponse = await appointmentAPI.getAppointments();
      console.log('Appointments Response:', appointmentsResponse);
      setAppointments(appointmentsResponse.data || []);
      
      // Fetch prescriptions
      const prescriptionsResponse = await prescriptionAPI.getPrescriptions();
      console.log('Prescriptions Response:', prescriptionsResponse);
      setPrescriptions(prescriptionsResponse.data?.prescriptions || prescriptionsResponse.data || []);
      
      // Fetch medications
      const medicationsResponse = await medicationAPI.getMedications();
      console.log('Medications Response:', medicationsResponse);
      setMedications(medicationsResponse.data || []);
      
      // Extract unique patients from appointments
      const uniquePatients = new Map();
      const appointmentData = appointmentsResponse.data || [];
      appointmentData.forEach(apt => {
        if (apt.patient && typeof apt.patient === 'object') {
          uniquePatients.set(apt.patient._id, apt.patient);
        }
      });
      setPatients(Array.from(uniquePatients.values()));
      
      // Calculate stats
      calculateStats(appointmentData, prescriptionsResponse.data?.prescriptions || prescriptionsResponse.data || []);
      
    } catch (err) {
      console.error('Error fetching data:', err);
      console.error('Error details:', err.response?.data);
      setError(`Failed to load dashboard data: ${err.response?.data?.message || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (appointmentData, prescriptionData) => {
    const today = new Date().toISOString().split('T')[0];
    
    const todayAppointments = appointmentData.filter(apt => apt.date.split('T')[0] === today).length;
    const completedAppointments = appointmentData.filter(apt => apt.status === 'completed').length;
    const upcomingAppointments = appointmentData.filter(apt => apt.status === 'scheduled').length;
    
    // Prescription status breakdown
    const pendingPrescriptions = prescriptionData.filter(p => p.status === 'pending').length;
    const acceptedPrescriptions = prescriptionData.filter(p => p.status === 'accepted').length;
    const rejectedPrescriptions = prescriptionData.filter(p => p.status === 'rejected').length;
    const processedPrescriptions = prescriptionData.filter(p => p.status === 'processed').length;
    
    setStats({
      todayAppointments,
      totalPatients: patients.length,
      totalPrescriptions: prescriptionData.length,
      pendingPrescriptions,
      acceptedPrescriptions,
      rejectedPrescriptions,
      processedPrescriptions,
      completedAppointments,
      upcomingAppointments
    });
  };

  // Search and filter functions
  const handleSearch = (term) => {
    setSearchTerm(term);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setSearchFilters({
      status: '',
      dateFrom: '',
      dateTo: ''
    });
  };

  const handleFilterChange = (filterKey, value) => {
    setSearchFilters(prev => ({
      ...prev,
      [filterKey]: value
    }));
  };

  // Apply search and filters
  useEffect(() => {
    let filtered = [...appointments];

    // Apply search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(apt => {
        const patientName = apt.patient && typeof apt.patient === 'object' 
          ? `${apt.patient.firstName} ${apt.patient.lastName}`.toLowerCase()
          : '';
        const reason = apt.reasonForVisit?.toLowerCase() || '';
        
        return patientName.includes(term) || reason.includes(term);
      });
    }

    // Apply filters
    if (searchFilters.status) {
      filtered = filtered.filter(apt => apt.status === searchFilters.status);
    }
    if (searchFilters.dateFrom) {
      filtered = filtered.filter(apt => apt.date >= searchFilters.dateFrom);
    }
    if (searchFilters.dateTo) {
      filtered = filtered.filter(apt => apt.date <= searchFilters.dateTo);
    }

    setFilteredAppointments(filtered);
  }, [appointments, searchTerm, searchFilters]);

  // Modal handlers
  const handleViewPatient = (patient, appointment = null) => {
    const patientAppointments = appointments.filter(apt => 
      apt.patient && typeof apt.patient === 'object' ? apt.patient._id === patient._id : apt.patient === patient._id
    );
    const patientPrescriptions = prescriptions.filter(pres => pres.patient._id === patient._id);
    
    setSelectedPatient({ ...patient, appointments: patientAppointments, prescriptions: patientPrescriptions });
    setSelectedAppointment(appointment);
    setShowPatientModal(true);
  };

  const handleCreatePrescription = (patient, appointment = null) => {
    setSelectedPatient(patient);
    setSelectedAppointment(appointment);
    setShowPrescriptionModal(true);
  };

  const handleSavePrescription = async (prescriptionData) => {
    try {
      setLoading(true);
      await prescriptionAPI.createPrescription(prescriptionData);
      
      // Refresh prescriptions
      const prescriptionsResponse = await prescriptionAPI.getPrescriptions();
      setPrescriptions(prescriptionsResponse.data.prescriptions || []);
      
      setShowPrescriptionModal(false);
      alert('Prescription saved successfully!');
    } catch (err) {
      console.error('Error saving prescription:', err);
      setError('Failed to save prescription');
    } finally {
      setLoading(false);
    }
  };

  // Medication management functions
  const handleAddMedication = () => {
    setSelectedMedication(null);
    setShowMedicationModal(true);
  };

  const handleEditMedication = (medication) => {
    setSelectedMedication(medication);
    setShowMedicationModal(true);
  };

  const handleSaveMedication = async (medicationData) => {
    try {
      setLoading(true);
      
      if (selectedMedication) {
        // Update existing medication
        await medicationAPI.updateMedication(selectedMedication._id, medicationData);
        alert('Medication updated successfully!');
      } else {
        // Create new medication
        await medicationAPI.createMedication(medicationData);
        alert('Medication added successfully!');
      }
      
      // Refresh medications
      const medicationsResponse = await medicationAPI.getMedications();
      setMedications(medicationsResponse.data || []);
      
      setShowMedicationModal(false);
      setSelectedMedication(null);
    } catch (err) {
      console.error('Error saving medication:', err);
      setError(`Failed to ${selectedMedication ? 'update' : 'add'} medication: ${err.response?.data?.message || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMedication = async (medicationId) => {
    if (!window.confirm('Are you sure you want to delete this medication?')) {
      return;
    }

    try {
      setLoading(true);
      await medicationAPI.deleteMedication(medicationId);
      
      // Refresh medications
      const medicationsResponse = await medicationAPI.getMedications();
      setMedications(medicationsResponse.data || []);
      
      alert('Medication deleted successfully!');
    } catch (err) {
      console.error('Error deleting medication:', err);
      setError(`Failed to delete medication: ${err.response?.data?.message || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const getStatusBadge = (status) => {
    const statusClasses = {
      scheduled: 'bg-green-100 text-green-800',
      completed: 'bg-blue-100 text-blue-800',
      cancelled: 'bg-red-100 text-red-800',
      'no-show': 'bg-orange-100 text-orange-800'
    };

    return (
      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${statusClasses[status] || 'bg-gray-100 text-gray-800'}`}>
        {status === 'no-show' ? 'No Show' : status?.charAt(0).toUpperCase() + status?.slice(1)}
      </span>
    );
  };

  // Show loading spinner while auth is being checked
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Header */}
          <div className="mb-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between">
              <h1 className="text-2xl font-bold text-gray-900">
                Doctor Dashboard
              </h1>
              <div className="mt-3 md:mt-0">
                <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
                  <p className="text-sm font-medium text-blue-800">
                    Welcome, Dr. {user?.firstName} {user?.lastName} | {user?.specialization}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md">
              {error}
              <button
                className="ml-2 font-bold"
                onClick={() => setError(null)}
              >
                ×
              </button>
            </div>
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-12 w-12 bg-primary-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Today's Appointments</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.todayAppointments}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-12 w-12 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Total Patients</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.totalPatients}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-12 w-12 bg-purple-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Prescriptions</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.totalPrescriptions}</p>
                  <div className="text-xs text-gray-500 mt-1">
                    {stats.pendingPrescriptions > 0 && (
                      <span className="text-yellow-600 font-medium">
                        {stats.pendingPrescriptions} pending
                      </span>
                    )}
                    {stats.rejectedPrescriptions > 0 && (
                      <span className="text-red-600 font-medium ml-2">
                        {stats.rejectedPrescriptions} rejected
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Completed</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.completedAppointments}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-12 w-12 bg-orange-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Upcoming</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.upcomingAppointments}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="mb-6">
            <nav className="flex space-x-4 overflow-x-auto border-b border-gray-200 pb-2">
              <button
                onClick={() => setActiveTab('appointments')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'appointments'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                📅 My Appointments
              </button>
              <button
                onClick={() => setActiveTab('patients')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'patients'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                👥 My Patients
              </button>
              <button
                onClick={() => setActiveTab('prescriptions')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'prescriptions'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                💊 Prescriptions
              </button>
              <button
                onClick={() => setActiveTab('medications')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'medications'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                🏥 Medications
              </button>
            </nav>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <SearchBar
              placeholder={`Search ${activeTab}...`}
              onSearch={handleSearch}
              onClear={handleClearSearch}
              showAdvancedFilters={activeTab === 'appointments'}
              filters={searchFilters}
              onFilterChange={handleFilterChange}
            />
          </div>

          {/* Content based on active tab */}
          {activeTab === 'appointments' && (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">My Appointments</h3>
                
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mr-3"></div>
                    <span className="text-gray-500">Loading appointments...</span>
                  </div>
                ) : filteredAppointments.length > 0 ? (
                  <div className="space-y-4">
                    {filteredAppointments.map((appointment) => (
                      <div key={appointment._id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="text-lg font-medium text-gray-900">
                                {appointment.patient && typeof appointment.patient === 'object' 
                                  ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                                  : 'Unknown Patient'}
                              </h4>
                              {getStatusBadge(appointment.status)}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                              <p><span className="font-medium">Date:</span> {formatDate(appointment.date)}</p>
                              <p><span className="font-medium">Time:</span> {appointment.timeSlot?.startTime} - {appointment.timeSlot?.endTime}</p>
                              <p><span className="font-medium">Reason:</span> {appointment.reasonForVisit}</p>
                            </div>
                          </div>
                          <div className="ml-4 flex space-x-2">
                            <button
                              onClick={() => handleViewPatient(appointment.patient, appointment)}
                              className="text-primary-600 hover:text-primary-900 text-sm font-medium"
                            >
                              View Patient
                            </button>
                            {appointment.status === 'completed' && (
                              <button
                                onClick={() => handleCreatePrescription(appointment.patient, appointment)}
                                className="text-purple-600 hover:text-purple-900 text-sm font-medium"
                              >
                                Create Prescription
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <p className="text-gray-500 text-lg font-medium">No appointments found</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'patients' && (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">My Patients</h3>
                
                {patients.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {patients
                      .filter(patient => 
                        !searchTerm || 
                        `${patient.firstName} ${patient.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
                      )
                      .map((patient) => (
                      <div key={patient._id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                              <svg className="h-6 w-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                              </svg>
                            </div>
                            <div className="ml-4">
                              <h4 className="text-sm font-medium text-gray-900">
                                {patient.firstName} {patient.lastName}
                              </h4>
                              <p className="text-sm text-gray-500">{patient.email}</p>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 flex space-x-2">
                          <button
                            onClick={() => handleViewPatient(patient)}
                            className="flex-1 text-center text-primary-600 hover:text-primary-900 text-sm font-medium border border-primary-600 rounded px-3 py-1"
                          >
                            View Details
                          </button>
                          <button
                            onClick={() => handleCreatePrescription(patient)}
                            className="flex-1 text-center text-white bg-primary-600 hover:bg-primary-700 text-sm font-medium rounded px-3 py-1"
                          >
                            New Prescription
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <p className="text-gray-500 text-lg font-medium">No patients found</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'prescriptions' && (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Prescriptions</h3>
                
                {prescriptions.length > 0 ? (
                  <div className="space-y-4">
                    {prescriptions
                      .filter(prescription => 
                        !searchTerm || 
                        `${prescription.patient.firstName} ${prescription.patient.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        prescription.diagnosis.toLowerCase().includes(searchTerm.toLowerCase())
                      )
                      .map((prescription) => (
                      <div key={prescription._id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-lg font-medium text-gray-900">
                            {prescription.patient.firstName} {prescription.patient.lastName}
                          </h4>
                          <span className="text-sm text-gray-500">
                            {formatDate(prescription.createdAt)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600 mb-3">
                          <p><span className="font-medium">Diagnosis:</span> {prescription.diagnosis}</p>
                          <p><span className="font-medium">Medications:</span> {prescription.medications?.length || 0} items</p>
                          <p><span className="font-medium">Status:</span> 
                            <span className={`ml-2 px-2 py-1 text-xs rounded-full ${
                              prescription.status === 'processed' 
                                ? 'bg-green-100 text-green-800'
                                : prescription.status === 'accepted'
                                ? 'bg-blue-100 text-blue-800'
                                : prescription.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {prescription.status === 'processed' ? 'Processed' 
                               : prescription.status === 'accepted' ? 'Accepted by Pharmacist'
                               : prescription.status === 'rejected' ? 'Rejected by Pharmacist'
                               : 'Pending Review'}
                            </span>
                          </p>
                          <p><span className="font-medium">Created:</span> {formatDate(prescription.createdAt)}</p>
                        </div>
                        <div className="text-sm text-gray-600">
                          <p><span className="font-medium">Symptoms:</span> {prescription.symptoms}</p>
                          {prescription.status === 'rejected' && prescription.rejectionReason && (
                            <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-md">
                              <p className="text-red-800"><span className="font-medium">Rejection Reason:</span> {prescription.rejectionReason}</p>
                              {prescription.reviewedAt && (
                                <p className="text-red-600 text-xs mt-1">Reviewed on {formatDate(prescription.reviewedAt)}</p>
                              )}
                            </div>
                          )}
                          {prescription.status === 'accepted' && prescription.reviewedAt && (
                            <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-md">
                              <p className="text-blue-800"><span className="font-medium">Status:</span> Accepted by pharmacist</p>
                              <p className="text-blue-600 text-xs mt-1">Reviewed on {formatDate(prescription.reviewedAt)}</p>
                            </div>
                          )}
                          {prescription.status === 'processed' && prescription.processedAt && (
                            <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-md">
                              <p className="text-green-800"><span className="font-medium">Status:</span> Prescription processed and dispensed</p>
                              <p className="text-green-600 text-xs mt-1">Processed on {formatDate(prescription.processedAt)}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-gray-500 text-lg font-medium">No prescriptions found</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'medications' && (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">Medication Management</h3>
                  <button
                    onClick={handleAddMedication}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={loading}
                  >
                    Add Medication
                  </button>
                </div>
                
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mr-3"></div>
                    <span className="text-gray-500">Loading medications...</span>
                  </div>
                ) : medications.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Medication
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Category
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Form
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Quantity
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Price
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Expiry Date
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {medications
                          .filter(medication => 
                            !searchTerm || 
                            medication.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            medication.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            (medication.genericName && medication.genericName.toLowerCase().includes(searchTerm.toLowerCase()))
                          )
                          .map((medication) => {
                            const isExpiringSoon = new Date(medication.expiryDate) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                            const isLowStock = medication.quantity <= medication.reorderLevel;
                            
                            return (
                              <tr key={medication._id} className={`hover:bg-gray-50 ${isExpiringSoon || isLowStock ? 'bg-yellow-50' : ''}`}>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="text-sm font-medium text-gray-900">{medication.name}</div>
                                  {medication.genericName && (
                                    <div className="text-sm text-gray-500">{medication.genericName}</div>
                                  )}
                                  {medication.dosage && (
                                    <div className="text-xs text-gray-400">{medication.dosage}</div>
                                  )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {medication.category}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {medication.form}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`text-sm ${isLowStock ? 'text-red-600 font-medium' : 'text-gray-900'}`}>
                                    {medication.quantity}
                                    {isLowStock && (
                                      <span className="ml-1 text-xs text-red-500">(Low)</span>
                                    )}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  ${medication.price?.toFixed(2) || '0.00'}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`text-sm ${isExpiringSoon ? 'text-red-600 font-medium' : 'text-gray-900'}`}>
                                    {formatDate(medication.expiryDate)}
                                    {isExpiringSoon && (
                                      <span className="ml-1 text-xs text-red-500">(Soon)</span>
                                    )}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                                  <button
                                    onClick={() => handleEditMedication(medication)}
                                    className="text-blue-600 hover:text-blue-900"
                                    disabled={loading}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDeleteMedication(medication._id)}
                                    className="text-red-600 hover:text-red-900"
                                    disabled={loading}
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                    </svg>
                    <p className="text-gray-500 text-lg font-medium">No medications found</p>
                    <p className="text-gray-400 text-sm">Add medications to get started</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Patient Details Modal */}
      {showPatientModal && selectedPatient && (
        <PatientDetailsModal
          patient={selectedPatient}
          appointments={selectedPatient.appointments || []}
          prescriptions={selectedPatient.prescriptions || []}
          onClose={() => {
            setShowPatientModal(false);
            setSelectedPatient(null);
            setSelectedAppointment(null);
          }}
          onCreatePrescription={handleCreatePrescription}
        />
      )}

      {/* Prescription Modal */}
      {showPrescriptionModal && selectedPatient && (
        <PrescriptionModal
          patient={selectedPatient}
          appointment={selectedAppointment}
          onSave={handleSavePrescription}
          onClose={() => {
            setShowPrescriptionModal(false);
            setSelectedPatient(null);
            setSelectedAppointment(null);
          }}
          isLoading={loading}
        />
      )}

      {/* Medication Modal */}
      {showMedicationModal && (
        <MedicationModal
          isOpen={showMedicationModal}
          medication={selectedMedication}
          onSave={handleSaveMedication}
          onClose={() => {
            setShowMedicationModal(false);
            setSelectedMedication(null);
          }}
          isLoading={loading}
        />
      )}
    </div>
  );
};

export default DoctorDashboard;
