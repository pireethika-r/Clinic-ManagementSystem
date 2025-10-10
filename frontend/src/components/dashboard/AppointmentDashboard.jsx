import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../common/Navbar';
import SearchBar from '../common/SearchBar';
import AnalyticsCards from '../common/AnalyticsCards';
import AppointmentsTable from '../common/AppointmentsTable';
import EditAppointmentModal from '../common/EditAppointmentModal';
import PDFReportGenerator from '../common/PDFReportGenerator';
import { appointmentAPI, usersAPI, adminAPI } from '../../utils/api';

const AppointmentDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('upcoming');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [queuePatients, setQueuePatients] = useState([]);
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPDFGenerator, setShowPDFGenerator] = useState(false);
  
  // Calendar view states
  const [calendarView, setCalendarView] = useState('month');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFilters, setSearchFilters] = useState({
    status: '',
    dateFrom: '',
    dateTo: ''
  });
  const [filteredAppointments, setFilteredAppointments] = useState([]);
  
  // Stats
  const [stats, setStats] = useState({
    totalAppointments: 0,
    scheduledAppointments: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
    todaysAppointments: 0
  });

  // Fetch initial data
  useEffect(() => {
    // Only fetch data if user is available
    if (!user) return;
    
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        
        // Fetch doctors
        const doctorsResponse = await usersAPI.getDoctors();
        setDoctors(doctorsResponse.data);
        
        // Fetch patients
        const patientsResponse = await adminAPI.getAllUsers({ role: 'user' });
        setPatients(patientsResponse.data.users || []);
        
        // Fetch appointments with filters based on active tab
        await fetchAppointments();
        
        // Fetch stats
        await fetchStats();
        
      } catch (err) {
        console.error('Error fetching initial data:', err);
        setError('Failed to load dashboard data. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchInitialData();
  }, [user]); // Add user as dependency

  // Fetch appointments whenever filters change
  useEffect(() => {
    if (activeTab === 'queue') {
      fetchQueuePatients();
    } else {
      fetchAppointments();
    }
  }, [activeTab, selectedDoctor, selectedDate, selectedStatus, currentPage]);
  
  // Fetch appointment statistics
  const fetchStats = async () => {
    try {
      // Get today's date in the format YYYY-MM-DD
      const today = new Date().toISOString().split('T')[0];
      
      // Fetch all appointments for stats
      const allApptsResponse = await appointmentAPI.getAppointments();
      const allAppts = allApptsResponse.data;
      
      // Count appointments by status
      const scheduled = allAppts.filter(apt => apt.status === 'scheduled').length;
      const completed = allAppts.filter(apt => apt.status === 'completed').length;
      const cancelled = allAppts.filter(apt => apt.status === 'cancelled').length;
      
      // Count today's appointments
      const todaysAppts = allAppts.filter(apt => {
        const aptDate = new Date(apt.date).toISOString().split('T')[0];
        return aptDate === today;
      }).length;
      
      setStats({
        totalAppointments: allAppts.length,
        scheduledAppointments: scheduled,
        completedAppointments: completed,
        cancelledAppointments: cancelled,
        todaysAppointments: todaysAppts
      });
      
    } catch (err) {
      console.error('Error fetching appointment stats:', err);
    }
  };

  // Fetch appointments based on current filters
  const fetchAppointments = async () => {
    try {
      setLoading(true);
      console.log('Fetching appointments with filters, activeTab:', activeTab);
      
      // Build query params based on filters
      const params = {};
      
      // Filter by status based on active tab
      if (activeTab === 'upcoming') {
        params.status = 'scheduled';
      } else if (activeTab === 'completed') {
        params.status = 'completed';
      } else if (activeTab === 'cancelled') {
        params.status = 'cancelled,no-show';
      }
      
      // Apply additional filters
      if (selectedDoctor) params.doctorId = selectedDoctor;
      if (selectedDate) params.date = selectedDate;
      if (selectedStatus) params.status = selectedStatus;
      
      // Pagination
      params.page = currentPage;
      params.limit = 10;
      
      console.log('Fetching appointments with params:', params);
      
      // Fetch appointments with filters
      const response = await appointmentAPI.getAppointments(params);
      console.log('Appointment response:', response.data);
      
      setAppointments(response.data);
      
      // Set total pages based on response
      setTotalPages(Math.ceil(response.data.length / 10) || 1);
      
      // Update queue on tab change if active tab is 'queue'
      if (activeTab === 'queue') {
        fetchQueuePatients();
      }
      
    } catch (err) {
      console.error('Error fetching appointments:', err);
      setError('Failed to fetch appointments. Please try again later.');
    } finally {
      setLoading(false);
    }
  };
  
  // Fetch patients in queue
  const fetchQueuePatients = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      console.log('Fetching queue for date:', today);
      
      const response = await appointmentAPI.getQueue({
        date: today
      });
      
      console.log('Queue response:', response.data);
      
      // Sort by queue position first, then by time
      const sortedPatients = response.data.sort((a, b) => {
        // First priority: Sort by queue position if both have one
        if (a.queuePosition && b.queuePosition) {
          return a.queuePosition - b.queuePosition;
        }
        // Second priority: If one has queue position and other doesn't, prioritize the one with position
        if (a.queuePosition && !b.queuePosition) return -1;
        if (!a.queuePosition && b.queuePosition) return 1;
        
        // Fallback to time if no queue position or equal positions
        return a.timeSlot.startTime.localeCompare(b.timeSlot.startTime);
      });
      
      console.log('Sorted queue patients:', sortedPatients);
      setQueuePatients(sortedPatients);
    } catch (err) {
      console.error('Error fetching queue patients:', err);
      setError('Failed to fetch queue. Please try again later.');
    }
  };
  
  // Handle appointment status change
  const handleStatusChange = async (appointmentId, newStatus) => {
    try {
      setLoading(true);
      
      await appointmentAPI.updateAppointment(appointmentId, {
        status: newStatus
      });
      
      // Update the appointments list
      setAppointments(
        appointments.map((apt) =>
          apt._id === appointmentId ? { ...apt, status: newStatus } : apt
        )
      );
      
      // Refresh stats
      await fetchStats();
      
      // If in queue view, refresh queue
      if (activeTab === 'queue') {
        fetchQueuePatients();
      }
      
      alert(`Appointment status updated to ${newStatus}`);
    } catch (err) {
      console.error('Error updating appointment status:', err);
      setError('Failed to update appointment status. Please try again later.');
    } finally {
      setLoading(false);
    }
  };
  
  // Add patient to queue
  const addPatientToQueue = async (appointmentId) => {
    try {
      setLoading(true);
      console.log('Adding appointment to queue:', appointmentId);
      
      // Call the API to add patient to queue
      const response = await appointmentAPI.addToQueue(appointmentId);
      console.log('Add to queue response:', response);
      
      // Update the appointment in the local state
      setAppointments(prevAppointments => 
        prevAppointments.map(apt => 
          apt._id === appointmentId ? { ...apt, inQueue: true } : apt
        )
      );
      
      // Refresh all data to ensure consistency
      await fetchQueuePatients();
      await fetchAppointments();
      
      alert('Patient added to queue successfully');
    } catch (err) {
      console.error('Error adding patient to queue:', err);
      const errorMessage = err.response?.data?.message || 'Failed to add patient to queue. Please try again later.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  // Remove patient from queue
  const removePatientFromQueue = async (appointmentId) => {
    try {
      setLoading(true);
      console.log('Removing appointment from queue:', appointmentId);
      
      // Call the API to remove patient from queue
      const response = await appointmentAPI.removeFromQueue(appointmentId);
      console.log('Remove from queue response:', response);
      
      // Update the appointment in the local state
      setAppointments(prevAppointments => 
        prevAppointments.map(apt => 
          apt._id === appointmentId ? { ...apt, inQueue: false } : apt
        )
      );
      
      // Refresh all data to ensure consistency
      await fetchQueuePatients();
      await fetchAppointments();
      
      alert('Patient removed from queue successfully');
    } catch (err) {
      console.error('Error removing patient from queue:', err);
      const errorMessage = err.response?.data?.message || 'Failed to remove patient from queue. Please try again later.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  // Format date for display
  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  // Get patient name by ID
  const getPatientName = (patientId) => {
    const patient = patients.find((p) => p._id === patientId);
    return patient ? `${patient.firstName} ${patient.lastName}` : 'Unknown Patient';
  };

  // Get doctor name by ID
  const getDoctorName = (doctorId) => {
    const doctor = doctors.find((d) => d._id === doctorId);
    return doctor ? `Dr. ${doctor.firstName} ${doctor.lastName}` : 'Unknown Doctor';
  };

  // Handle appointment selection for viewing details
  const handleViewAppointment = (appointment) => {
    setSelectedAppointment(appointment);
    setShowAppointmentModal(true);
  };

  // Handle appointment editing
  const handleEditAppointment = (appointment) => {
    setSelectedAppointment(appointment);
    setShowEditModal(true);
  };

  // Handle appointment saving
  const handleSaveAppointment = async (appointmentId, updateData) => {
    try {
      setLoading(true);
      
      // Make the API call to update the appointment
      const response = await appointmentAPI.updateAppointment(appointmentId, updateData);
      console.log('Update response:', response);
      
      // Update the appointments list with the new data
      setAppointments(prevAppointments => 
        prevAppointments.map(apt => 
          apt._id === appointmentId ? { ...apt, ...updateData } : apt
        )
      );
      
      // Refresh data to ensure everything is up to date
      await fetchAppointments();
      await fetchStats();
      
      setShowEditModal(false);
      alert('Appointment updated successfully');
    } catch (err) {
      console.error('Error updating appointment:', err);
      setError('Failed to update appointment. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  // Handle appointment deletion
  const handleDeleteAppointment = async (appointmentId) => {
    try {
      setLoading(true);
      
      // Instead of actually deleting, we set the status to cancelled
      await appointmentAPI.updateAppointment(appointmentId, { status: 'cancelled' });
      
      // Refresh all data
      await fetchAppointments();
      await fetchStats();
      
      setShowEditModal(false);
      alert('Appointment cancelled successfully');
    } catch (err) {
      console.error('Error cancelling appointment:', err);
      setError('Failed to cancel appointment. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  // Search and filter functions
  const handleSearch = (term) => {
    setSearchTerm(term);
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setSearchFilters({
      status: '',
      dateFrom: '',
      dateTo: ''
    });
    setCurrentPage(1);
  };

  const handleFilterChange = (filterKey, value) => {
    setSearchFilters(prev => ({
      ...prev,
      [filterKey]: value
    }));
    setCurrentPage(1);
  };

  // Apply search and filters to appointments
  const applySearchAndFilters = () => {
    let filtered = [...appointments];

    // Apply search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(apt => {
        const patientName = apt.patient && typeof apt.patient === 'object' 
          ? `${apt.patient.firstName} ${apt.patient.lastName}`.toLowerCase()
          : '';
        const doctorName = apt.doctor && typeof apt.doctor === 'object'
          ? `${apt.doctor.firstName} ${apt.doctor.lastName}`.toLowerCase()
          : '';
        const reason = apt.reasonForVisit?.toLowerCase() || '';
        
        return patientName.includes(term) || 
               doctorName.includes(term) || 
               reason.includes(term);
      });
    }

    // Apply status filter
    if (searchFilters.status) {
      filtered = filtered.filter(apt => apt.status === searchFilters.status);
    }

    // Apply date filters
    if (searchFilters.dateFrom) {
      filtered = filtered.filter(apt => apt.date >= searchFilters.dateFrom);
    }
    if (searchFilters.dateTo) {
      filtered = filtered.filter(apt => apt.date <= searchFilters.dateTo);
    }

    setFilteredAppointments(filtered);
  };

  // Apply search and filters whenever relevant data changes
  useEffect(() => {
    applySearchAndFilters();
  }, [appointments, searchTerm, searchFilters]);
  
  // Reset filters
  const resetFilters = () => {
    setSelectedDoctor('');
    setSelectedDate('');
    setSelectedStatus('');
    setCurrentPage(1);
    handleClearSearch();
  };

  // Get current appointments based on search and filters
  const getCurrentAppointments = () => {
    if (activeTab === 'queue') {
      return queuePatients;
    }
    
    // If there's a search term or filters are applied, use filtered list
    if (searchTerm || Object.values(searchFilters).some(value => value)) {
      return filteredAppointments;
    }
    
    // Otherwise return all appointments
    return appointments;
  };

  // Render filter section
  const renderFilters = () => {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <h3 className="font-medium text-gray-700 mb-3">Filter Appointments</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Doctor Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Doctor</label>
            <select
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              className="input-field"
            >
              <option value="">All Doctors</option>
              {doctors.map((doctor) => (
                <option key={doctor._id} value={doctor._id}>
                  Dr. {doctor.firstName} {doctor.lastName}
                </option>
              ))}
            </select>
          </div>
          
          {/* Date Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="input-field"
            />
          </div>
          
          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="input-field"
            >
              <option value="">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no-show">No Show</option>
            </select>
          </div>
          
          {/* Reset Button */}
          <div className="flex items-end">
            <button
              onClick={resetFilters}
              className="btn-secondary w-full"
            >
              Reset Filters
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Render appointments table
  const renderAppointmentsTable = () => {
    return (
      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Doctor
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date & Time
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Reason
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-4 text-center text-gray-500">
                    Loading appointments...
                  </td>
                </tr>
              ) : appointments.length > 0 ? (
                appointments.map((appointment) => (
                  <tr key={appointment._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                          <svg className="h-6 w-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {appointment.patient && typeof appointment.patient === 'object' 
                              ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                              : getPatientName(appointment.patient)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {appointment.doctor && typeof appointment.doctor === 'object'
                          ? `Dr. ${appointment.doctor.firstName} ${appointment.doctor.lastName}`
                          : getDoctorName(appointment.doctor)}
                      </div>
                      <div className="text-xs text-gray-500">
                        {appointment.doctor && typeof appointment.doctor === 'object' 
                          ? appointment.doctor.specialization 
                          : ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatDate(appointment.date)}</div>
                      <div className="text-xs text-gray-500">{appointment.timeSlot.startTime} - {appointment.timeSlot.endTime}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900 truncate max-w-[200px]" title={appointment.reasonForVisit}>
                        {appointment.reasonForVisit}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full
                        ${appointment.status === 'scheduled' ? 'bg-green-100 text-green-800' : 
                          appointment.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                          appointment.status === 'no-show' ? 'bg-orange-100 text-orange-800' :
                          'bg-red-100 text-red-800'} 
                        capitalize`}
                      >
                        {appointment.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleViewAppointment(appointment)}
                        className="text-primary-600 hover:text-primary-900 mr-3"
                      >
                        View
                      </button>
                      {appointment.status === 'scheduled' && (
                        <>
                          <button
                            onClick={() => handleStatusChange(appointment._id, 'completed')}
                            className="text-blue-600 hover:text-blue-900 mr-3"
                          >
                            Complete
                          </button>
                          <button
                            onClick={() => handleStatusChange(appointment._id, 'no-show')}
                            className="text-orange-600 hover:text-orange-900 mr-3"
                          >
                            No-Show
                          </button>
                        </>
                      )}
                      {activeTab === 'queue' ? (
                        <button
                          onClick={() => removePatientFromQueue(appointment._id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Remove
                        </button>
                      ) : appointment.status === 'scheduled' && (
                        <button
                          onClick={() => addPatientToQueue(appointment._id)}
                          className="text-green-600 hover:text-green-900"
                        >
                          Add to Queue
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-4 text-center text-gray-500">
                    No appointments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{(currentPage - 1) * 10 + 1}</span> to{" "}
                  <span className="font-medium">
                    {Math.min(currentPage * 10, appointments.length)}
                  </span>{" "}
                  of <span className="font-medium">{appointments.length}</span> results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50"
                  >
                    <span className="sr-only">Previous</span>
                    <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>
                  {[...Array(totalPages).keys()].map((page) => (
                    <button
                      key={page + 1}
                      onClick={() => setCurrentPage(page + 1)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        currentPage === page + 1
                          ? "z-10 bg-primary-50 border-primary-500 text-primary-600"
                          : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      {page + 1}
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50"
                  >
                    <span className="sr-only">Next</span>
                    <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Render queue management section
  const renderQueueManagement = () => {
    return (
      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-lg leading-6 font-medium text-gray-900">Live Patient Queue</h3>
              <p className="mt-1 text-sm text-gray-500">
                Manage patients currently in the queue. Patients are ordered by queue position.
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-primary-600">{queuePatients.length}</p>
              <p className="text-sm text-gray-500">Patients in Queue</p>
            </div>
          </div>
          
          {/* Refresh button */}
          <div className="flex justify-end mb-4">
            <button 
              onClick={fetchQueuePatients} 
              className="px-3 py-2 bg-blue-50 text-blue-600 rounded-md text-sm flex items-center hover:bg-blue-100"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh Queue
            </button>
          </div>
          
          <div className="mt-4 border-t border-gray-200 pt-4">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mr-3"></div>
                <span className="text-gray-500">Loading queue...</span>
              </div>
            ) : queuePatients.length === 0 ? (
              <div className="text-center py-8">
                <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <p className="text-gray-500 text-lg font-medium">No patients in queue</p>
                <p className="text-gray-400 text-sm">Add patients from scheduled appointments to get started</p>
              </div>
            ) : (
              <div className="space-y-3">
                {queuePatients.map((appointment, index) => (
                  <div 
                    key={appointment._id} 
                    className="flex flex-col md:flex-row md:items-center justify-between bg-gray-50 p-4 rounded-lg border border-gray-200 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center flex-1">
                      <div className="bg-primary-100 rounded-full h-12 w-12 flex items-center justify-center text-primary-600 font-bold text-lg">
                        {appointment.queuePosition || index + 1}
                      </div>
                      <div className="ml-4 flex-1">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                          <h4 className="font-medium text-gray-900 text-lg">
                            {appointment.patient && typeof appointment.patient === 'object'
                              ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                              : getPatientName(appointment.patient)}
                          </h4>
                          <div className="text-left md:text-right mt-1 md:mt-0">
                            <p className="text-sm font-medium text-gray-700">
                              Dr. {appointment.doctor && typeof appointment.doctor === 'object'
                                ? `${appointment.doctor.firstName} ${appointment.doctor.lastName}`
                                : getDoctorName(appointment.doctor)}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-600">
                          <p><span className="font-medium">Scheduled:</span> {appointment.timeSlot.startTime}</p>
                          <p><span className="font-medium">Reason:</span> {appointment.reasonForVisit}</p>
                        </div>
                        {appointment.patient && typeof appointment.patient === 'object' && appointment.patient.phone && (
                          <p className="mt-1 text-sm text-gray-500">
                            <span className="font-medium">Phone:</span> {appointment.patient.phone}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 md:mt-0 md:ml-4 flex flex-wrap gap-2">
                      <button
                        onClick={() => handleStatusChange(appointment._id, 'completed')}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                        disabled={loading}
                      >
                        Complete
                      </button>
                      <button
                        onClick={() => handleStatusChange(appointment._id, 'no-show')}
                        className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                        disabled={loading}
                      >
                        No-Show
                      </button>
                      <button
                        onClick={() => removePatientFromQueue(appointment._id)}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                        disabled={loading}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Queue Statistics */}
            {queuePatients.length > 0 && (
              <div className="mt-6 pt-4 border-t border-gray-200">
                <div className="text-center">
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Average wait time:</span> ~{queuePatients.length * 15} minutes
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Based on 15 minutes per appointment
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Render calendar view (simplified)
  const renderCalendarView = () => {
    // Get current month and year
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    
    const month = currentMonth.getMonth();
    const year = currentMonth.getFullYear();
    
    // Group appointments by date
    const appointmentsByDate = {};
    appointments.forEach(apt => {
      const date = new Date(apt.date).toISOString().split('T')[0];
      if (!appointmentsByDate[date]) {
        appointmentsByDate[date] = [];
      }
      appointmentsByDate[date].push(apt);
    });
    
    return (
      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg leading-6 font-medium text-gray-900">
              Calendar View - {monthNames[month]} {year}
            </h3>
            <div className="flex space-x-2">
              <button
                onClick={() => {
                  const newMonth = new Date(currentMonth);
                  newMonth.setMonth(newMonth.getMonth() - 1);
                  setCurrentMonth(newMonth);
                }}
                className="btn-outline py-1 px-2"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentMonth(new Date())}
                className="btn-outline py-1 px-2"
              >
                Today
              </button>
              <button
                onClick={() => {
                  const newMonth = new Date(currentMonth);
                  newMonth.setMonth(newMonth.getMonth() + 1);
                  setCurrentMonth(newMonth);
                }}
                className="btn-outline py-1 px-2"
              >
                Next
              </button>
            </div>
          </div>
          
          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1">
            {/* Day headers */}
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center py-2 bg-gray-100 font-medium">
                {day}
              </div>
            ))}
            
            {/* Calendar days */}
            {Array(35).fill(null).map((_, index) => {
              // Calculate the date for this cell
              const firstDayOfMonth = new Date(year, month, 1);
              const dayOfWeek = firstDayOfMonth.getDay();
              const dayNumber = index - dayOfWeek + 1;
              const date = new Date(year, month, dayNumber);
              
              // Check if date is in current month
              const isCurrentMonth = date.getMonth() === month;
              
              // Format date for comparison with appointments
              const dateStr = date.toISOString().split('T')[0];
              
              // Get appointments for this date
              const dateAppointments = appointmentsByDate[dateStr] || [];
              
              return (
                <div
                  key={index}
                  className={`min-h-[80px] p-1 border ${
                    isCurrentMonth ? 'bg-white' : 'bg-gray-50 text-gray-400'
                  } ${
                    new Date().toISOString().split('T')[0] === dateStr
                      ? 'border-primary-500'
                      : 'border-gray-200'
                  }`}
                >
                  <div className="text-right">
                    {dayNumber > 0 && dayNumber <= new Date(year, month + 1, 0).getDate() && dayNumber}
                  </div>
                  {isCurrentMonth && dateAppointments.length > 0 && (
                    <div className="mt-1">
                      <div className="text-xs bg-primary-100 text-primary-800 rounded px-1 py-0.5 text-center">
                        {dateAppointments.length} appointments
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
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
                Appointment Management Dashboard
              </h1>
              <div className="mt-3 md:mt-0 flex items-center space-x-3">
                <button
                  onClick={() => setShowPDFGenerator(true)}
                  className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-md text-sm font-medium flex items-center focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Generate Report
                </button>
                <div className="bg-orange-50 border border-orange-200 rounded-lg px-4 py-2">
                  <p className="text-sm font-medium text-orange-800">
                    Welcome, {user?.firstName} {user?.lastName} | {user?.role.replace('_', ' ')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Enhanced Analytics Dashboard */}
          <AnalyticsCards appointments={appointments} stats={stats} />
          
          {/* Tabs Navigation */}
          <div className="mb-6">
            <nav className="flex space-x-4 overflow-x-auto border-b border-gray-200 pb-2">
              <button
                onClick={() => setActiveTab('upcoming')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'upcoming'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Upcoming Appointments
              </button>
              <button
                onClick={() => setActiveTab('completed')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'completed'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Completed
              </button>
              <button
                onClick={() => setActiveTab('cancelled')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'cancelled'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Cancelled
              </button>
              <button
                onClick={() => {
                  setActiveTab('queue');
                  fetchQueuePatients();
                }}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'queue'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Patient Queue
              </button>
              <button
                onClick={() => setActiveTab('calendar')}
                className={`px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'calendar'
                    ? 'text-primary-600 border-b-2 border-primary-500'
                    : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Calendar
              </button>
            </nav>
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
          
          {/* Search Bar */}
          {activeTab !== 'queue' && activeTab !== 'calendar' && (
            <div className="mb-6">
              <SearchBar
                placeholder="Search by patient name, doctor, or reason..."
                onSearch={handleSearch}
                onClear={handleClearSearch}
                showAdvancedFilters={true}
                filters={searchFilters}
                onFilterChange={handleFilterChange}
              />
            </div>
          )}

          {/* Legacy Filters (can be removed later) */}
          {activeTab !== 'queue' && activeTab !== 'calendar' && renderFilters()}
          
          {/* Content based on active tab */}
          {activeTab === 'queue' ? (
            renderQueueManagement()
          ) : activeTab === 'calendar' ? (
            renderCalendarView()
          ) : (
            <>
              {console.log('Rendering AppointmentsTable with', getCurrentAppointments().length, 'appointments')}
              <AppointmentsTable
                appointments={getCurrentAppointments()}
                loading={loading}
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                onViewAppointment={handleViewAppointment}
                onEditAppointment={handleEditAppointment}
                onStatusChange={handleStatusChange}
                onAddToQueue={addPatientToQueue}
                onRemoveFromQueue={removePatientFromQueue}
                activeTab={activeTab}
                getPatientName={getPatientName}
                getDoctorName={getDoctorName}
              />
            </>
          )}
        </div>
      </div>
      
      {/* Edit Appointment Modal */}
      {showEditModal && selectedAppointment && (
        <EditAppointmentModal
          appointment={selectedAppointment}
          onSave={handleSaveAppointment}
          onDelete={handleDeleteAppointment}
          onClose={() => setShowEditModal(false)}
          doctors={doctors}
          isLoading={loading}
        />
      )}

      {/* PDF Report Generator */}
      {showPDFGenerator && (
        <PDFReportGenerator
          appointments={appointments}
          stats={stats}
          dateRange={{
            from: searchFilters.dateFrom,
            to: searchFilters.dateTo
          }}
          onClose={() => setShowPDFGenerator(false)}
        />
      )}

      {/* Appointment Details Modal */}
      {showAppointmentModal && selectedAppointment && (
        <div className="modal-overlay animate-fade-in">
          <div className="modal-content animate-bounce-in max-w-2xl">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Appointment Details</h3>
                <button
                  onClick={() => setShowAppointmentModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            <div className="p-6">
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-gray-500">Patient</h4>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedAppointment.patient && typeof selectedAppointment.patient === 'object'
                        ? `${selectedAppointment.patient.firstName} ${selectedAppointment.patient.lastName}`
                        : getPatientName(selectedAppointment.patient)}
                    </p>
                    {selectedAppointment.patient && typeof selectedAppointment.patient === 'object' && (
                      <>
                        <p className="mt-1 text-sm text-gray-900">{selectedAppointment.patient.email}</p>
                        <p className="mt-1 text-sm text-gray-900">{selectedAppointment.patient.phone}</p>
                      </>
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-gray-500">Doctor</h4>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedAppointment.doctor && typeof selectedAppointment.doctor === 'object'
                        ? `Dr. ${selectedAppointment.doctor.firstName} ${selectedAppointment.doctor.lastName}`
                        : getDoctorName(selectedAppointment.doctor)}
                    </p>
                    {selectedAppointment.doctor && typeof selectedAppointment.doctor === 'object' && (
                      <p className="mt-1 text-sm text-gray-900">{selectedAppointment.doctor.specialization}</p>
                    )}
                  </div>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-gray-200 pt-4">
                  <div>
                    <h4 className="text-sm font-medium text-gray-500">Appointment Date</h4>
                    <p className="mt-1 text-sm text-gray-900">
                      {formatDate(selectedAppointment.date)}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-gray-500">Time Slot</h4>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedAppointment.timeSlot.startTime} - {selectedAppointment.timeSlot.endTime}
                    </p>
                  </div>
                </div>
                
                <div className="border-t border-gray-200 pt-4">
                  <h4 className="text-sm font-medium text-gray-500">Reason for Visit</h4>
                  <p className="mt-1 text-sm text-gray-900">
                    {selectedAppointment.reasonForVisit}
                  </p>
                </div>
                
                {selectedAppointment.notes && (
                  <div className="border-t border-gray-200 pt-4">
                    <h4 className="text-sm font-medium text-gray-500">Additional Notes</h4>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedAppointment.notes}
                    </p>
                  </div>
                )}
                
                <div className="border-t border-gray-200 pt-4">
                  <h4 className="text-sm font-medium text-gray-500">Status</h4>
                  <span className={`mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                    ${selectedAppointment.status === 'scheduled' ? 'bg-green-100 text-green-800' : 
                      selectedAppointment.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                      selectedAppointment.status === 'no-show' ? 'bg-orange-100 text-orange-800' :
                      'bg-red-100 text-red-800'} 
                    capitalize`}
                  >
                    {selectedAppointment.status}
                  </span>
                </div>
              </div>
              
              <div className="mt-8 flex justify-end space-x-4">
                <button
                  onClick={() => setShowAppointmentModal(false)}
                  className="btn-outline"
                >
                  Close
                </button>
                
                {selectedAppointment.status === 'scheduled' && (
                  <>
                    <button
                      onClick={() => {
                        handleStatusChange(selectedAppointment._id, 'completed');
                        setShowAppointmentModal(false);
                      }}
                      className="btn-blue"
                    >
                      Mark as Completed
                    </button>
                    <button
                      onClick={() => {
                        handleStatusChange(selectedAppointment._id, 'cancelled');
                        setShowAppointmentModal(false);
                      }}
                      className="btn-danger"
                    >
                      Cancel Appointment
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentDashboard;
