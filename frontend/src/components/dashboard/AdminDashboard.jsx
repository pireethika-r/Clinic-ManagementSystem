import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../common/Navbar';
import axios from 'axios';
import { adminAPI } from '../../utils/api';
import { jsPDF } from 'jspdf';

const AdminDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [showAddScheduleModal, setShowAddScheduleModal] = useState(false);
  const [showEditScheduleModal, setShowEditScheduleModal] = useState(false);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [scheduleSearchTerm, setScheduleSearchTerm] = useState('');
  const [scheduleDayFilter, setScheduleDayFilter] = useState('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [stats, setStats] = useState({
    totalUsers: 0,
    doctors: 0,
    pharmacists: 0,
    labManagers: 0,
    appointmentManagers: 0,
    patients: 0
  });

  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'doctor',
    phone: '',
    specialization: '',
    licenseNumber: '',
    department: '',
    gender: 'male',
    address: {
      street: '',
      city: '',
      state: '',
      zipCode: ''
    }
  });
  
  const [newSchedule, setNewSchedule] = useState({
    doctor: '',
    dayOfWeek: 'Monday',
    timeSlots: [
      {
        startTime: '09:00',
        endTime: '09:30',
        isAvailable: true,
        maxAppointments: 1,
        currentAppointments: 0
      }
    ],
    location: '',
    notes: '',
    isActive: true
  });

  // Fetch users and calculate stats
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(''); // Clear any previous errors
      const loadingTimeout = setTimeout(() => {
        if (loading) {
          setError('Loading is taking longer than expected. Please wait...');
        }
      }, 5000);
      
      // Use the adminAPI instead of direct axios call
      const response = await adminAPI.getAllUsers();
      
      // Clear the timeout as we received a response
      clearTimeout(loadingTimeout);
      
      console.log('API Response:', response.data); // Debug log
      
      // Ensure response.data is an array
      const usersData = Array.isArray(response.data) ? response.data : 
                       response.data.users ? response.data.users : [];
      
      setUsers(usersData);
      
      // Calculate stats
      const userStats = usersData.reduce((acc, user) => {
        acc.totalUsers++;
        if (user.role === 'doctor') acc.doctors++;
        else if (user.role === 'pharmacist') acc.pharmacists++;
        else if (user.role === 'lab_manager') acc.labManagers++;
        else if (user.role === 'appointment_manager') acc.appointmentManagers++;
        else if (user.role === 'user') acc.patients++;
        return acc;
      }, {
        totalUsers: 0,
        doctors: 0,
        pharmacists: 0,
        labManagers: 0,
        appointmentManagers: 0,
        patients: 0
      });
      
      setStats(userStats);
      setError('');
    } catch (err) {
      const errorMessage = err.response?.data?.message || err.message || 'Failed to fetch users';
      setError(errorMessage);
      console.error('Error fetching users:', err);
      
      // Set empty users array on error
      setUsers([]);
      setStats({
        totalUsers: 0,
        doctors: 0,
        pharmacists: 0,
        labManagers: 0,
        appointmentManagers: 0,
        patients: 0
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch doctor schedules
  const fetchSchedules = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await adminAPI.getDoctorSchedules();
      setSchedules(response.data);
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch doctor schedules');
      console.error('Error fetching schedules:', err);
      setSchedules([]);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchUsers();
      
      // Get doctor list for schedule management
      const doctorsList = users.filter(user => user.role === 'doctor');
      setDoctors(doctorsList);
      
      // Fetch schedules when switching to schedules tab
      if (activeTab === 'schedules') {
        fetchSchedules();
      }
    }
  }, [user, activeTab]);

  // Filter users based on search and role
  const filteredUsers = users.filter(u => {
    const fullName = `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase();
    const matchesSearch = fullName.includes(searchTerm.toLowerCase()) ||
                         (u.email && u.email.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  // Filter schedules based on search and day
  const filteredSchedules = schedules.filter(schedule => {
    const doctorName = `${schedule.doctor?.firstName || ''} ${schedule.doctor?.lastName || ''}`.toLowerCase();
    const specialization = (schedule.doctor?.specialization || '').toLowerCase();
    const location = (schedule.location || '').toLowerCase();
    
    const matchesSearch = scheduleSearchTerm === '' ||
                         doctorName.includes(scheduleSearchTerm.toLowerCase()) ||
                         specialization.includes(scheduleSearchTerm.toLowerCase()) ||
                         location.includes(scheduleSearchTerm.toLowerCase());
    
    const matchesDay = scheduleDayFilter === 'all' || schedule.dayOfWeek === scheduleDayFilter;
    
    return matchesSearch && matchesDay;
  });

  // Generate PDF report for doctor schedules
  const generateSchedulePDFReport = () => {
    try {
      const doc = new jsPDF();
      const currentDate = new Date().toLocaleDateString();
      
      // Header
      doc.setFontSize(20);
      doc.setTextColor(44, 62, 80);
      doc.text('CLINIQ+ Hospital Management System', 105, 20, { align: 'center' });
      
      doc.setFontSize(16);
      doc.text('Doctor Schedules Report', 105, 35, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(`Generated on: ${currentDate}`, 105, 45, { align: 'center' });
      
      // Summary statistics section
      doc.setFontSize(14);
      doc.setTextColor(44, 62, 80);
      doc.text('Summary Statistics', 20, 65);
      
      let yPos = 75;
      doc.setFontSize(10);
      doc.text(`Total Doctors: ${stats.doctors}`, 30, yPos);
      yPos += 8;
      doc.text(`Total Schedules: ${filteredSchedules.length}`, 30, yPos);
      yPos += 8;
      doc.text(`Active Schedules: ${filteredSchedules.filter(s => s.isActive).length}`, 30, yPos);
      yPos += 8;
      doc.text(`Inactive Schedules: ${filteredSchedules.filter(s => !s.isActive).length}`, 30, yPos);
      yPos += 20;
      
      // Schedule details header
      doc.setFontSize(14);
      doc.text('Doctor Schedules Details', 20, yPos);
      yPos += 15;
      
      // Table headers
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      const headers = ['Doctor', 'Specialization', 'Day', 'Location', 'Time Slots', 'Status'];
      const colWidths = [30, 30, 20, 30, 50, 20];
      let xPos = 20;
      
      // Draw header background
      doc.setFillColor(52, 152, 219);
      doc.rect(20, yPos - 5, 180, 10, 'F');
      
      doc.setTextColor(255, 255, 255);
      headers.forEach((header, index) => {
        doc.text(header, xPos + 2, yPos);
        xPos += colWidths[index];
      });
      
      yPos += 10;
      doc.setTextColor(0, 0, 0);
      
      // Table data
      filteredSchedules.forEach((schedule, index) => {
        if (yPos > 270) {
          doc.addPage();
          yPos = 30;
        }
        
        // Alternate row colors
        if (index % 2 === 0) {
          doc.setFillColor(241, 245, 249);
          doc.rect(20, yPos - 5, 180, 10, 'F');
        }
        
        xPos = 20;
        const timeSlots = schedule.timeSlots.map(slot => 
          `${slot.startTime}-${slot.endTime}`
        ).join(', ');
        
        const rowData = [
          `Dr. ${schedule.doctor?.firstName} ${schedule.doctor?.lastName}`,
          schedule.doctor?.specialization || 'N/A',
          schedule.dayOfWeek,
          schedule.location,
          timeSlots.length > 40 ? timeSlots.substring(0, 37) + '...' : timeSlots,
          schedule.isActive ? 'Active' : 'Inactive'
        ];
        
        rowData.forEach((data, colIndex) => {
          const text = doc.splitTextToSize(data, colWidths[colIndex] - 4);
          doc.text(text, xPos + 2, yPos);
          xPos += colWidths[colIndex];
        });
        
        yPos += 10;
      });
      
      // Analytics section
      yPos += 20;
      if (yPos > 250) {
        doc.addPage();
        yPos = 30;
      }
      
      doc.setFontSize(14);
      doc.setTextColor(44, 62, 80);
      doc.text('Analytics & Insights', 20, yPos);
      yPos += 15;
      
      // Day-wise distribution
      const dayWiseCount = {};
      filteredSchedules.forEach(schedule => {
        dayWiseCount[schedule.dayOfWeek] = (dayWiseCount[schedule.dayOfWeek] || 0) + 1;
      });
      
      doc.setFontSize(10);
      Object.entries(dayWiseCount).forEach(([day, count]) => {
        doc.text(`${day}: ${count} schedules`, 30, yPos);
        yPos += 8;
      });
      
      yPos += 10;
      const avgSlots = filteredSchedules.length > 0 
        ? (filteredSchedules.reduce((sum, s) => sum + s.timeSlots.length, 0) / filteredSchedules.length).toFixed(1)
        : '0';
      
      const totalSlots = filteredSchedules.reduce((sum, s) => 
        sum + s.timeSlots.reduce((slotSum, slot) => slotSum + slot.maxAppointments, 0), 0
      );
      
      doc.text(`Average Slots per Schedule: ${avgSlots}`, 30, yPos);
      yPos += 8;
      doc.text(`Total Available Appointment Slots: ${totalSlots}`, 30, yPos);
      
      // Footer
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(100, 100, 100);
        doc.text(`Page ${i} of ${pageCount}`, 105, 290, { align: 'center' });
        doc.text('CLINIQ+ Hospital Management System - Confidential', 105, 285, { align: 'center' });
      }
      
      // Save the PDF
      doc.save(`Doctor_Schedules_Report_${currentDate.replace(/\//g, '_')}.pdf`);
      
      // Show success message
      setSuccess('PDF report downloaded successfully!');
      setTimeout(() => setSuccess(''), 3000);
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      setError('Failed to generate PDF report. Please try again.');
      setTimeout(() => setError(''), 3000);
    }
  };

  // Add new user
  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      
      // Validate required fields based on role
      if (newUser.role === 'doctor' && !newUser.specialization) {
        setError('Specialization is required for doctors');
        setLoading(false);
        return;
      }
      
      if (newUser.role === 'doctor' && !newUser.licenseNumber) {
        setError('License number is required for doctors');
        setLoading(false);
        return;
      }
      
      if (!newUser.department) {
        setError('Department is required');
        setLoading(false);
        return;
      }
      
      // Use the admin API from utils/api.js instead of direct axios call
      await adminAPI.createUser(newUser);
      
      setSuccess('User added successfully!');
      setShowAddUserModal(false);
      
      // Reset form with all required fields
      setNewUser({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        role: 'doctor',
        phone: '',
        specialization: '',
        licenseNumber: '',
        department: '',
        gender: 'male',
        address: {
          street: '',
          city: '',
          state: '',
          zipCode: ''
        }
      });
      
      fetchUsers();
      
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error creating user:', err);
      if (err.response?.data?.errors) {
        // Format validation errors into a readable message
        const errorDetails = err.response.data.errors.map(e => e.msg).join(', ');
        setError(`Validation errors: ${errorDetails}`);
      } else {
        setError(err.response?.data?.message || 'Failed to add user');
      }
      setTimeout(() => setError(''), 5000);
    } finally {
      setLoading(false);
    }
  };

  // Update user role
  const handleUpdateRole = async (userId, newRole) => {
    try {
      setLoading(true);
      // Use the adminAPI instead of direct axios call
      await adminAPI.updateUser(userId, { role: newRole });
      
      setSuccess('User role updated successfully!');
      fetchUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error updating role:', err);
      setError(err.response?.data?.message || 'Failed to update user role');
      setTimeout(() => setError(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  // Delete user
  const handleDeleteUser = async (userId) => {
    if (window.confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      try {
        setLoading(true);
        // Use the adminAPI instead of direct axios call
        await adminAPI.deleteUser(userId);
        
        setSuccess('User deleted successfully!');
        fetchUsers();
        setTimeout(() => setSuccess(''), 3000);
      } catch (err) {
        console.error('Error deleting user:', err);
        
        if (err.response?.status === 400 && err.response?.data?.message?.includes('admin')) {
          setError('Cannot delete admin users');
        } else {
          setError(err.response?.data?.message || 'Failed to delete user');
        }
        
        setTimeout(() => setError(''), 3000);
      } finally {
        setLoading(false);
      }
    }
  };
  
  // Add new schedule
  const handleAddSchedule = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    try {
      setLoading(true);
      await adminAPI.createDoctorSchedule(newSchedule);
      setSuccess('Doctor schedule created successfully');
      setShowAddScheduleModal(false);
      setNewSchedule({
        doctor: '',
        dayOfWeek: 'Monday',
        timeSlots: [
          {
            startTime: '09:00',
            endTime: '09:30',
            isAvailable: true,
            maxAppointments: 1,
            currentAppointments: 0
          }
        ],
        location: '',
        notes: '',
        isActive: true
      });
      fetchSchedules();
    } catch (error) {
      console.error('Error creating schedule:', error);
      setError(error.response?.data?.message || 'Failed to create schedule');
    } finally {
      setLoading(false);
    }
  };
  
  // Update schedule
  const handleUpdateSchedule = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    if (!selectedSchedule) return;
    
    try {
      setLoading(true);
      await adminAPI.updateDoctorSchedule(selectedSchedule._id, {
        timeSlots: selectedSchedule.timeSlots,
        location: selectedSchedule.location,
        notes: selectedSchedule.notes,
        isActive: selectedSchedule.isActive
      });
      setSuccess('Doctor schedule updated successfully');
      setShowEditScheduleModal(false);
      setSelectedSchedule(null);
      fetchSchedules();
    } catch (error) {
      console.error('Error updating schedule:', error);
      setError(error.response?.data?.message || 'Failed to update schedule');
    } finally {
      setLoading(false);
    }
  };
  
  // Delete schedule
  const handleDeleteSchedule = async (scheduleId) => {
    if (window.confirm('Are you sure you want to delete this schedule? This action cannot be undone.')) {
      try {
        setLoading(true);
        await adminAPI.deleteDoctorSchedule(scheduleId);
        setSuccess('Schedule deleted successfully');
        fetchSchedules();
      } catch (error) {
        console.error('Error deleting schedule:', error);
        if (error.response?.data?.appointmentCount) {
          setError(`Cannot delete: Schedule has ${error.response.data.appointmentCount} future appointments`);
        } else {
          setError(error.response?.data?.message || 'Failed to delete schedule');
        }
      } finally {
        setLoading(false);
      }
    }
  };
  
  // Add time slot to schedule
  const handleAddTimeSlot = () => {
    setNewSchedule({
      ...newSchedule,
      timeSlots: [
        ...newSchedule.timeSlots,
        {
          startTime: '',
          endTime: '',
          isAvailable: true,
          maxAppointments: 1,
          currentAppointments: 0
        }
      ]
    });
  };
  
  // Remove time slot from schedule
  const handleRemoveTimeSlot = (index) => {
    const updatedTimeSlots = newSchedule.timeSlots.filter((_, i) => i !== index);
    setNewSchedule({
      ...newSchedule,
      timeSlots: updatedTimeSlots
    });
  };
  
  // Handle changes to time slot fields
  const handleTimeSlotChange = (index, field, value) => {
    const updatedTimeSlots = [...newSchedule.timeSlots];
    updatedTimeSlots[index] = {
      ...updatedTimeSlots[index],
      [field]: field === 'isAvailable' ? value : 
               field === 'maxAppointments' || field === 'currentAppointments' ? parseInt(value) : value
    };
    
    setNewSchedule({
      ...newSchedule,
      timeSlots: updatedTimeSlots
    });
  };
  
  // Add time slot to selected schedule when editing
  const handleAddTimeSlotToSelected = () => {
    if (!selectedSchedule) return;
    
    setSelectedSchedule({
      ...selectedSchedule,
      timeSlots: [
        ...selectedSchedule.timeSlots,
        {
          startTime: '',
          endTime: '',
          isAvailable: true,
          maxAppointments: 1,
          currentAppointments: 0
        }
      ]
    });
  };
  
  // Remove time slot from selected schedule when editing
  const handleRemoveTimeSlotFromSelected = (index) => {
    if (!selectedSchedule) return;
    
    const updatedTimeSlots = selectedSchedule.timeSlots.filter((_, i) => i !== index);
    setSelectedSchedule({
      ...selectedSchedule,
      timeSlots: updatedTimeSlots
    });
  };
  
  // Handle changes to time slot fields in selected schedule
  const handleSelectedTimeSlotChange = (index, field, value) => {
    if (!selectedSchedule) return;
    
    const updatedTimeSlots = [...selectedSchedule.timeSlots];
    updatedTimeSlots[index] = {
      ...updatedTimeSlots[index],
      [field]: field === 'isAvailable' ? value : 
               field === 'maxAppointments' || field === 'currentAppointments' ? parseInt(value) : value
    };
    
    setSelectedSchedule({
      ...selectedSchedule,
      timeSlots: updatedTimeSlots
    });
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 'admin': return 'badge-error';
      case 'doctor': return 'badge-info';
      case 'pharmacist': return 'badge-success';
      case 'lab_manager': return 'badge-warning';
      case 'appointment_manager': return 'badge badge-purple';
      default: return 'badge-info';
    }
  };

  const formatRole = (role) => {
    return role.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="card text-center">
          <h2 className="text-xl font-bold text-red-600 mb-2">Access Denied</h2>
          <p className="text-gray-600">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  // Sidebar navigation items
  const sidebarItems = [
    { id: 'overview', name: 'Dashboard', icon: '📊', active: activeTab === 'overview' },
    { id: 'users', name: 'User Management', icon: '👥', active: activeTab === 'users' },
    { id: 'doctors', name: 'Doctors', icon: '👨‍⚕️', active: activeTab === 'doctors' },
    { id: 'staff', name: 'Staff', icon: '💊', active: activeTab === 'staff' },
    { id: 'schedules', name: 'Doctor Schedules', icon: '�️', active: activeTab === 'schedules' },
    { id: 'reports', name: 'Reports', icon: '📝', active: false },
    { id: 'settings', name: 'Settings', icon: '⚙️', active: false },
  ];

  // Handle sidebar navigation
  const handleSidebarNavigation = (tabId) => {
    setActiveTab(tabId);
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
    <div className="flex min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Sidebar */}
      <div className={`${sidebarCollapsed ? 'w-20' : 'w-64'} bg-white shadow-xl fixed h-full overflow-y-auto transition-all duration-300 z-10 border-r border-gray-200`}>
        {/* Sidebar Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-primary-600 to-primary-700">
          <div className="flex items-center justify-between">
            {!sidebarCollapsed && (
              <div>
                <h2 className="text-xl font-bold text-white">CLINIQ+</h2>
                <p className="text-sm text-primary-100">Admin Panel</p>
              </div>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-white hover:bg-primary-700 p-2 rounded-lg transition-colors duration-200"
            >
              <svg className={`w-5 h-5 transform transition-transform duration-300 ${sidebarCollapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>
        </div>
        
        <div className="p-4">
          {/* User Profile Section */}
          <div className={`flex items-center space-x-3 mb-6 p-3 bg-gradient-to-r from-primary-50 to-blue-50 rounded-xl border border-primary-100 ${sidebarCollapsed ? 'justify-center' : ''}`}>
            <div className="w-10 h-10 bg-gradient-to-r from-primary-500 to-primary-600 rounded-full flex items-center justify-center shadow-md">
              <span className="text-white font-bold text-sm">
                {user?.firstName?.charAt(0) || 'A'}
              </span>
            </div>
            {!sidebarCollapsed && (
              <div>
                <p className="font-semibold text-gray-900">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-primary-600 font-medium">System Administrator</p>
              </div>
            )}
          </div>
          
          {/* Navigation Menu */}
          <nav className="space-y-2">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleSidebarNavigation(item.id)}
                className={`w-full flex items-center px-4 py-3 rounded-xl transition-all duration-200 group ${
                  item.active 
                    ? 'bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-md transform scale-105' 
                    : 'text-gray-700 hover:bg-gradient-to-r hover:from-gray-100 hover:to-gray-50 hover:shadow-sm'
                } ${sidebarCollapsed ? 'justify-center' : ''}`}
              >
                <span className={`text-lg ${item.active ? 'animate-pulse' : 'group-hover:scale-110 transition-transform duration-200'}`}>
                  {item.icon}
                </span>
                {!sidebarCollapsed && (
                  <span className="ml-3 font-medium">{item.name}</span>
                )}
                {!sidebarCollapsed && item.active && (
                  <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                )}
              </button>
            ))}
          </nav>
          
          {/* Quick Stats (if not collapsed) */}
          {!sidebarCollapsed && (
            <div className="mt-8 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200">
              <h4 className="text-sm font-semibold text-green-800 mb-2">Quick Stats</h4>
              <div className="space-y-1 text-xs text-green-700">
                <div className="flex justify-between">
                  <span>Total Users:</span>
                  <span className="font-bold">{stats.totalUsers}</span>
                </div>
                <div className="flex justify-between">
                  <span>Active Doctors:</span>
                  <span className="font-bold">{stats.doctors}</span>
                </div>
                <div className="flex justify-between">
                  <span>Schedules:</span>
                  <span className="font-bold">{schedules.length}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Main content */}
      <div className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'}`}>
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-8 bg-gradient-to-r from-white to-gray-50 rounded-2xl p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-primary-600 to-primary-800 bg-clip-text text-transparent">
                Admin Dashboard
              </h1>
              <p className="text-gray-600 mt-2 text-lg">Manage hospital staff and system overview</p>
              <div className="flex items-center mt-3 space-x-4 text-sm text-gray-500">
                <span className="flex items-center">
                  <div className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></div>
                  System Online
                </span>
                <span>|</span>
                <span>Last Updated: {new Date().toLocaleTimeString()}</span>
              </div>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowAddUserModal(true)}
                className="btn-primary shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
              >
                <svg className="w-5 h-5 mr-2 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Staff Member
              </button>
              {activeTab === 'schedules' && (
                <button
                  onClick={generateSchedulePDFReport}
                  className="bg-gradient-to-r from-green-500 to-green-600 text-white px-6 py-3 rounded-xl hover:from-green-600 hover:to-green-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 font-medium"
                >
                  <svg className="w-5 h-5 mr-2 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download PDF Report
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Alerts */}
        {success && (
          <div className="alert-success mb-6 animate-fade-in">
            <div className="flex items-center">
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              {success}
            </div>
          </div>
        )}

        {error && (
          <div className="alert-error mb-6 animate-fade-in">
            <div className="flex items-center">
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          </div>
        )}

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-2xl text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 cursor-pointer">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm font-medium">Total Users</p>
                <p className="text-3xl font-bold mt-1 animate-pulse">{stats.totalUsers}</p>
                <p className="text-blue-200 text-xs mt-1">↗ +5% from last month</p>
              </div>
              <div className="w-12 h-12 bg-blue-400 bg-opacity-30 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-100" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-2xl text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 cursor-pointer">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-sm font-medium">Doctors</p>
                <p className="text-3xl font-bold mt-1 animate-pulse">{stats.doctors}</p>
                <p className="text-green-200 text-xs mt-1">↗ +2 this week</p>
              </div>
              <div className="w-12 h-12 bg-green-400 bg-opacity-30 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-green-100" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-2xl text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 cursor-pointer">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-sm font-medium">Pharmacists</p>
                <p className="text-3xl font-bold mt-1 animate-pulse">{stats.pharmacists}</p>
                <p className="text-purple-200 text-xs mt-1">→ No change</p>
              </div>
              <div className="w-12 h-12 bg-purple-400 bg-opacity-30 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-100" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 p-6 rounded-2xl text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 cursor-pointer">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-100 text-sm font-medium">Lab Managers</p>
                <p className="text-3xl font-bold mt-1 animate-pulse">{stats.labManagers}</p>
                <p className="text-yellow-200 text-xs mt-1">↗ +1 recently</p>
              </div>
              <div className="w-12 h-12 bg-yellow-400 bg-opacity-30 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-yellow-100" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 p-6 rounded-2xl text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 cursor-pointer">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-indigo-100 text-sm font-medium">Appointment Mgrs</p>
                <p className="text-3xl font-bold mt-1 animate-pulse">{stats.appointmentManagers}</p>
                <p className="text-indigo-200 text-xs mt-1">→ Stable</p>
              </div>
              <div className="w-12 h-12 bg-indigo-400 bg-opacity-30 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-100" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-pink-500 to-pink-600 p-6 rounded-2xl text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 cursor-pointer">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-pink-100 text-sm font-medium">Patients</p>
                <p className="text-3xl font-bold mt-1 animate-pulse">{stats.patients}</p>
                <p className="text-pink-200 text-xs mt-1">↗ +12 today</p>
              </div>
              <div className="w-12 h-12 bg-pink-400 bg-opacity-30 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-pink-100" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 mb-8 overflow-hidden">
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-2">
            <p className="text-sm text-gray-600 font-medium">Dashboard Sections</p>
          </div>
          <div className="border-b border-gray-200">
            <nav className="flex space-x-1 px-6 overflow-x-auto">
              {[
                { id: 'overview', name: 'Overview', icon: '📊', desc: 'System overview & analytics' },
                { id: 'users', name: 'User Management', icon: '👥', desc: 'Manage all users' },
                { id: 'doctors', name: 'Doctors', icon: '👨‍⚕️', desc: 'Doctor profiles' },
                { id: 'staff', name: 'Staff', icon: '🏥', desc: 'Staff management' },
                { id: 'schedules', name: 'Doctor Schedules', icon: '🗓️', desc: 'Schedule management' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`group relative py-4 px-6 font-medium text-sm whitespace-nowrap transition-all duration-300 ${
                    activeTab === tab.id
                      ? 'text-primary-700 bg-gradient-to-b from-primary-50 to-primary-100 border-b-3 border-primary-500'
                      : 'text-gray-600 hover:text-primary-600 hover:bg-gradient-to-b hover:from-gray-50 hover:to-gray-100'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <span className={`text-lg transition-transform duration-200 ${
                      activeTab === tab.id ? 'scale-110' : 'group-hover:scale-105'
                    }`}>
                      {tab.icon}
                    </span>
                    <span>{tab.name}</span>
                  </div>
                  
                  {/* Tooltip */}
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-1 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap">
                    {tab.desc}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
                  </div>
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {/* Recent Activity Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow duration-300">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Recent Activity</h3>
                <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center p-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl border border-blue-200 hover:shadow-sm transition-all duration-200">
                  <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center mr-4 shadow-md">
                    <span className="text-white text-lg">👨‍⚕️</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">New doctor registered</p>
                    <p className="text-sm text-blue-600 font-medium">Dr. Sarah Johnson - Cardiology</p>
                    <p className="text-xs text-gray-500">2 hours ago</p>
                  </div>
                </div>
                
                <div className="flex items-center p-4 bg-gradient-to-r from-green-50 to-green-100 rounded-xl border border-green-200 hover:shadow-sm transition-all duration-200">
                  <div className="w-12 h-12 bg-gradient-to-r from-green-500 to-green-600 rounded-full flex items-center justify-center mr-4 shadow-md">
                    <span className="text-white text-lg">💊</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">Inventory updated</p>
                    <p className="text-sm text-green-600 font-medium">500+ medications restocked</p>
                    <p className="text-xs text-gray-500">5 hours ago</p>
                  </div>
                </div>
                
                <div className="flex items-center p-4 bg-gradient-to-r from-yellow-50 to-yellow-100 rounded-xl border border-yellow-200 hover:shadow-sm transition-all duration-200">
                  <div className="w-12 h-12 bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-full flex items-center justify-center mr-4 shadow-md">
                    <span className="text-white text-lg">🔬</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">Lab results processed</p>
                    <p className="text-sm text-yellow-600 font-medium">45 test results completed</p>
                    <p className="text-xs text-gray-500">1 day ago</p>
                  </div>
                </div>
                
                <div className="flex items-center p-4 bg-gradient-to-r from-purple-50 to-purple-100 rounded-xl border border-purple-200 hover:shadow-sm transition-all duration-200">
                  <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-purple-600 rounded-full flex items-center justify-center mr-4 shadow-md">
                    <span className="text-white text-lg">📅</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">Schedules updated</p>
                    <p className="text-sm text-purple-600 font-medium">12 doctor schedules modified</p>
                    <p className="text-xs text-gray-500">2 days ago</p>
                  </div>
                </div>
              </div>
            </div>

            {/* System Status Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow duration-300">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">System Status</h3>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                  <span className="text-sm font-medium text-green-600">All Systems Operational</span>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-200">
                  <div className="flex items-center">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                      <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span className="font-medium text-gray-900">Database</span>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                    <span className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></span>
                    Online
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-200">
                  <div className="flex items-center">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                      <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 8a6 6 0 01-7.743 5.743L10 14l-1 1-1 1H6v2H2v-4l4.257-4.257A6 6 0 1118 8zm-6-4a1 1 0 100 2 2 2 0 012 2 1 1 0 102 0 4 4 0 00-4-4z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span className="font-medium text-gray-900">Authentication</span>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                    <span className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></span>
                    Active
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-200">
                  <div className="flex items-center">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                      <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z" />
                        <path fillRule="evenodd" d="M3 8a2 2 0 012-2v9a2 2 0 002 2h8a2 2 0 002-2V6a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span className="font-medium text-gray-900">Backup System</span>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                    <span className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></span>
                    Running
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-200">
                  <div className="flex items-center">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                      <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 2L3 7v11a1 1 0 001 1h12a1 1 0 001-1V7l-7-5zM9 9h2v2H9V9z" />
                      </svg>
                    </div>
                    <span className="font-medium text-gray-900">Notifications</span>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                    <span className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></span>
                    Enabled
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Analytics Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow duration-300">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Quick Analytics</h3>
                <div className="text-sm text-gray-500">Last 30 days</div>
              </div>
              <div className="space-y-4">
                <div className="p-4 bg-gradient-to-r from-indigo-50 to-indigo-100 rounded-xl border border-indigo-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-indigo-700">Active Schedules</span>
                    <span className="text-lg font-bold text-indigo-600">{filteredSchedules.filter(s => s.isActive).length}</span>
                  </div>
                  <div className="w-full bg-indigo-200 rounded-full h-2">
                    <div 
                      className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(filteredSchedules.filter(s => s.isActive).length / (filteredSchedules.length || 1)) * 100}%` }}
                    ></div>
                  </div>
                </div>
                
                <div className="p-4 bg-gradient-to-r from-emerald-50 to-emerald-100 rounded-xl border border-emerald-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-emerald-700">Total Doctors</span>
                    <span className="text-lg font-bold text-emerald-600">{stats.doctors}</span>
                  </div>
                  <div className="text-xs text-emerald-600 font-medium">↗ +{Math.floor(Math.random() * 5) + 1} this month</div>
                </div>
                
                <div className="p-4 bg-gradient-to-r from-orange-50 to-orange-100 rounded-xl border border-orange-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-orange-700">Total Staff</span>
                    <span className="text-lg font-bold text-orange-600">{stats.totalUsers - stats.patients}</span>
                  </div>
                  <div className="text-xs text-orange-600 font-medium">→ Stable workforce</div>
                </div>
                
                <div className="p-4 bg-gradient-to-r from-rose-50 to-rose-100 rounded-xl border border-rose-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-rose-700">Avg. Slots per Schedule</span>
                    <span className="text-lg font-bold text-rose-600">
                      {filteredSchedules.length > 0 
                        ? (filteredSchedules.reduce((sum, s) => sum + s.timeSlots.length, 0) / filteredSchedules.length).toFixed(1)
                        : '0'
                      }
                    </span>
                  </div>
                  <div className="text-xs text-rose-600 font-medium">📊 Efficiency metric</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">User Management</h3>
              <div className="flex items-center space-x-4">
                {/* Search */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search users..."
                    className="input-search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                {/* Role Filter */}
                <select
                  className="input-field w-48"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">All Roles</option>
                  <option value="user">Patients</option>
                  <option value="doctor">Doctors</option>
                  <option value="pharmacist">Pharmacists</option>
                  <option value="lab_manager">Lab Managers</option>
                  <option value="appointment_manager">Appointment Managers</option>
                  <option value="admin">Admins</option>
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="table-header text-left">Name</th>
                    <th className="table-header text-left">Email</th>
                    <th className="table-header text-left">Role</th>
                    <th className="table-header text-left">Joined</th>
                    <th className="table-header text-left">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {loading ? (
                    <tr>
                      <td colSpan="5" className="table-cell text-center py-8">
                        <div className="loading-spinner mx-auto"></div>
                        <p className="text-gray-500 mt-2">Loading users...</p>
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="table-cell text-center py-8">
                        <p className="text-gray-500">No users found</p>
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u._id} className="hover:bg-gray-50 transition-colors duration-150">
                        <td className="table-cell">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center mr-3">
                              <span className="text-primary-600 font-semibold text-sm">
                                {u.firstName?.charAt(0).toUpperCase() || '?'}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{u.firstName} {u.lastName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-cell">
                          <p className="text-gray-900">{u.email}</p>
                        </td>
                        <td className="table-cell">
                          <span className={`badge ${getRoleBadgeColor(u.role)}`}>
                            {formatRole(u.role)}
                          </span>
                        </td>
                        <td className="table-cell">
                          <p className="text-gray-500">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </p>
                        </td>
                        <td className="table-cell">
                          <div className="flex items-center space-x-2">
                            <select
                              value={u.role}
                              onChange={(e) => handleUpdateRole(u._id, e.target.value)}
                              className="text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
                              disabled={u.role === 'admin' && u._id === user.id}
                            >
                              <option value="user">Patient</option>
                              <option value="doctor">Doctor</option>
                              <option value="pharmacist">Pharmacist</option>
                              <option value="lab_manager">Lab Manager</option>
                              <option value="appointment_manager">Appointment Manager</option>
                              <option value="admin">Admin</option>
                            </select>
                            {u._id !== user.id && (
                              <button
                                onClick={() => handleDeleteUser(u._id)}
                                className="text-red-600 hover:text-red-800 transition-colors duration-150"
                                title="Delete user"
                              >
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" clipRule="evenodd" />
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293z" clipRule="evenodd" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Other tabs content */}
        {(activeTab === 'doctors' || activeTab === 'staff') && (
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">
                {activeTab === 'doctors' ? 'Doctors Management' : 'Staff Management'}
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
              {filteredUsers
                .filter(u => activeTab === 'doctors' ? u.role === 'doctor' : ['pharmacist', 'lab_manager', 'appointment_manager'].includes(u.role))
                .map((u) => (
                  <div key={u._id} className="bg-gray-50 rounded-lg p-6 hover:shadow-md transition-shadow duration-200">
                    <div className="flex items-center mb-4">
                      <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                        <span className="text-primary-600 font-bold text-lg">
                          {u.firstName?.charAt(0).toUpperCase() || '?'}
                        </span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900">{u.firstName} {u.lastName}</h4>
                        <span className={`badge ${getRoleBadgeColor(u.role)} mt-1`}>
                          {formatRole(u.role)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm text-gray-600">
                      <p><strong>Email:</strong> {u.email}</p>
                      <p><strong>Joined:</strong> {new Date(u.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="flex justify-end mt-4 space-x-2">
                      <button className="btn-outline text-xs py-1 px-3">
                        View Details
                      </button>
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateRole(u._id, e.target.value)}
                        className="text-xs border border-gray-300 rounded px-2 py-1"
                      >
                        <option value="user">Patient</option>
                        <option value="doctor">Doctor</option>
                        <option value="pharmacist">Pharmacist</option>
                        <option value="lab_manager">Lab Manager</option>
                        <option value="appointment_manager">Appointment Manager</option>
                      </select>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
        
        {/* Doctor Schedules Tab */}
        {activeTab === 'schedules' && !loading && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
            <div className="p-6 border-b border-gray-200">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Doctor Schedules</h3>
                  <p className="text-gray-600 mt-1">
                    Manage doctor availability and appointment time slots
                  </p>
                </div>
                <button
                  className="bg-gradient-to-r from-primary-500 to-primary-600 text-white px-6 py-3 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 font-medium"
                  onClick={() => setShowAddScheduleModal(true)}
                >
                  <svg className="w-5 h-5 mr-2 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Add Schedule
                </button>
              </div>
              
              {/* Search and Filter Section */}
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center">
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      placeholder="Search by doctor name, specialization, or location..."
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200"
                      value={scheduleSearchTerm}
                      onChange={(e) => setScheduleSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
                
                <div className="sm:w-48">
                  <select
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200"
                    value={scheduleDayFilter}
                    onChange={(e) => setScheduleDayFilter(e.target.value)}
                  >
                    <option value="all">All Days</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>
                
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <span className="font-medium">Found:</span>
                  <span className="bg-primary-100 text-primary-700 px-3 py-1 rounded-full font-semibold">
                    {filteredSchedules.length} schedules
                  </span>
                </div>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Doctor</th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Day</th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Location</th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Time Slots</th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mb-4"></div>
                          <p className="text-gray-500 font-medium">Loading schedules...</p>
                        </div>
                      </td>
                    </tr>
                  ) : filteredSchedules.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <svg className="w-16 h-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 7V3a4 4 0 118 0v4m-4 0V3m0 4h.01M12 8v5l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <p className="text-gray-500 font-medium mb-2">
                            {scheduleSearchTerm || scheduleDayFilter !== 'all' ? 'No schedules match your search' : 'No schedules found'}
                          </p>
                          <p className="text-gray-400 text-sm mb-4">
                            {scheduleSearchTerm || scheduleDayFilter !== 'all' ? 'Try adjusting your search criteria' : 'Get started by adding your first schedule'}
                          </p>
                          <button
                            className="bg-gradient-to-r from-primary-500 to-primary-600 text-white px-6 py-3 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 font-medium"
                            onClick={() => setShowAddScheduleModal(true)}
                          >
                            Add Schedule
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredSchedules.map((schedule) => (
                      <tr key={schedule._id} className="hover:bg-gradient-to-r hover:from-gray-50 hover:to-blue-50 transition-all duration-200">
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-12 w-12 rounded-full bg-gradient-to-r from-blue-500 to-blue-600 flex items-center justify-center shadow-md">
                              <span className="text-white font-bold text-sm">
                                {schedule.doctor?.firstName?.charAt(0)}{schedule.doctor?.lastName?.charAt(0)}
                              </span>
                            </div>
                            <div className="ml-4">
                              <div className="font-semibold text-gray-900">
                                Dr. {schedule.doctor?.firstName} {schedule.doctor?.lastName}
                              </div>
                              <div className="text-sm text-gray-600 font-medium">
                                {schedule.doctor?.specialization || 'General Medicine'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                            {schedule.dayOfWeek}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span className="text-gray-900">{schedule.location}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="max-h-24 overflow-y-auto space-y-1">
                            {schedule.timeSlots.map((slot, index) => (
                              <div key={index} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-1 text-sm">
                                <span className={`font-medium ${slot.isAvailable ? 'text-green-700' : 'text-red-700'}`}>
                                  {slot.startTime} - {slot.endTime}
                                </span>
                                <span className="text-xs bg-white px-2 py-1 rounded-full text-gray-600">
                                  {slot.currentAppointments}/{slot.maxAppointments}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${
                            schedule.isActive 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-red-100 text-red-800'
                          }`}>
                            <div className={`w-2 h-2 rounded-full mr-2 ${
                              schedule.isActive ? 'bg-green-400 animate-pulse' : 'bg-red-400'
                            }`}></div>
                            {schedule.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end space-x-3">
                            <button
                              onClick={() => {
                                setSelectedSchedule(schedule);
                                setShowEditScheduleModal(true);
                              }}
                              className="text-primary-600 hover:text-primary-800 font-medium transition-colors duration-200 hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteSchedule(schedule._id)}
                              className="text-red-600 hover:text-red-800 font-medium transition-colors duration-200 hover:underline"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Add User Modal */}
        {showAddUserModal && (
          <div className="modal-overlay animate-fade-in">
            <div className="modal-content animate-bounce-in">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Add New Staff Member</h3>
                  <button
                    onClick={() => setShowAddUserModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <form onSubmit={handleAddUser} className="p-6">
                {/* Form Sections Tabs */}
                <div className="mb-6 border-b border-gray-200">
                  <div className="flex space-x-6">
                    <button 
                      type="button" 
                      className="py-2 px-1 border-b-2 border-primary-500 text-primary-600 font-medium"
                    >
                      Basic Information
                    </button>
                  </div>
                </div>
                
                {/* Basic Info Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      First Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      value={newUser.firstName}
                      onChange={(e) => setNewUser({...newUser, firstName: e.target.value})}
                      placeholder="Enter first name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Last Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      value={newUser.lastName}
                      onChange={(e) => setNewUser({...newUser, lastName: e.target.value})}
                      placeholder="Enter last name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      className="input-field"
                      value={newUser.email}
                      onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                      placeholder="Enter email address"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      minLength="6"
                      className="input-field"
                      value={newUser.password}
                      onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                      placeholder="Enter password (min 6 characters)"
                    />
                    {newUser.password && newUser.password.length < 6 && (
                      <p className="text-xs text-red-600 mt-1">Password must be at least 6 characters</p>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Role <span className="text-red-600">*</span>
                    </label>
                    <select
                      required
                      className="input-field"
                      value={newUser.role}
                      onChange={(e) => setNewUser({...newUser, role: e.target.value})}
                    >
                      <option value="doctor">Doctor</option>
                      <option value="pharmacist">Pharmacist</option>
                      <option value="lab_manager">Lab Manager</option>
                      <option value="appointment_manager">Appointment Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Phone <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="tel"
                      className="input-field"
                      value={newUser.phone}
                      onChange={(e) => setNewUser({...newUser, phone: e.target.value})}
                      placeholder="Enter phone number"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Gender
                    </label>
                    <select
                      className="input-field"
                      value={newUser.gender}
                      onChange={(e) => setNewUser({...newUser, gender: e.target.value})}
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Department <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      value={newUser.department}
                      onChange={(e) => setNewUser({...newUser, department: e.target.value})}
                      placeholder="Enter department"
                      required
                    />
                  </div>
                </div>
                
                {/* Address Information */}
                <div className="mt-8 pt-6 border-t border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Address Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Street</label>
                      <input
                        type="text"
                        className="input-field"
                        value={newUser.address.street}
                        onChange={(e) => setNewUser({
                          ...newUser, 
                          address: {...newUser.address, street: e.target.value}
                        })}
                        placeholder="Enter street address"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
                      <input
                        type="text"
                        className="input-field"
                        value={newUser.address.city}
                        onChange={(e) => setNewUser({
                          ...newUser, 
                          address: {...newUser.address, city: e.target.value}
                        })}
                        placeholder="Enter city"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">State</label>
                      <input
                        type="text"
                        className="input-field"
                        value={newUser.address.state}
                        onChange={(e) => setNewUser({
                          ...newUser, 
                          address: {...newUser.address, state: e.target.value}
                        })}
                        placeholder="Enter state"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Zip Code</label>
                      <input
                        type="text"
                        className="input-field"
                        value={newUser.address.zipCode}
                        onChange={(e) => setNewUser({
                          ...newUser, 
                          address: {...newUser.address, zipCode: e.target.value}
                        })}
                        placeholder="Enter zip code"
                      />
                    </div>
                  </div>
                </div>
                
                {/* Professional Details Section - conditional based on role */}
                {newUser.role === 'doctor' && (
                  <div className="mt-8 pt-6 border-t border-gray-200">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Doctor Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Specialization <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          className="input-field"
                          value={newUser.specialization}
                          onChange={(e) => setNewUser({...newUser, specialization: e.target.value})}
                          placeholder="Enter medical specialization"
                          required
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          License Number <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          className="input-field"
                          value={newUser.licenseNumber}
                          onChange={(e) => setNewUser({...newUser, licenseNumber: e.target.value})}
                          placeholder="Enter license number"
                          required
                        />
                      </div>
                    </div>
                  </div>
                )}                
                <div className="flex justify-end space-x-4 mt-8">
                  <button
                    type="button"
                    onClick={() => setShowAddUserModal(false)}
                    className="btn-outline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary disabled:opacity-50"
                  >
                    {loading ? 'Adding...' : 'Add User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Schedule Modal */}
        {showAddScheduleModal && (
          <div className="modal-overlay animate-fade-in">
            <div className="modal-content animate-bounce-in max-h-screen overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Add Doctor Schedule</h3>
                  <button
                    onClick={() => setShowAddScheduleModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <form onSubmit={handleAddSchedule} className="p-6">
                <div className="grid grid-cols-1 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Doctor <span className="text-red-600">*</span>
                    </label>
                    <select
                      required
                      className="input-field"
                      value={newSchedule.doctor}
                      onChange={(e) => setNewSchedule({...newSchedule, doctor: e.target.value})}
                    >
                      <option value="">Select Doctor</option>
                      {users.filter(u => u.role === 'doctor').map((doctor) => (
                        <option key={doctor._id} value={doctor._id}>
                          {doctor.firstName} {doctor.lastName} ({doctor.specialization || 'No specialization'})
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Day of Week <span className="text-red-600">*</span>
                    </label>
                    <select
                      required
                      className="input-field"
                      value={newSchedule.dayOfWeek}
                      onChange={(e) => setNewSchedule({...newSchedule, dayOfWeek: e.target.value})}
                    >
                      <option value="Monday">Monday</option>
                      <option value="Tuesday">Tuesday</option>
                      <option value="Wednesday">Wednesday</option>
                      <option value="Thursday">Thursday</option>
                      <option value="Friday">Friday</option>
                      <option value="Saturday">Saturday</option>
                      <option value="Sunday">Sunday</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Location <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      value={newSchedule.location}
                      onChange={(e) => setNewSchedule({...newSchedule, location: e.target.value})}
                      placeholder="Enter location (e.g., Room 101, Building A)"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <textarea
                      className="input-field"
                      value={newSchedule.notes}
                      onChange={(e) => setNewSchedule({...newSchedule, notes: e.target.value})}
                      placeholder="Additional notes (optional)"
                      rows="3"
                    ></textarea>
                  </div>
                  
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-gray-700">
                        Time Slots <span className="text-red-600">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleAddTimeSlot}
                        className="text-sm text-primary-600 hover:text-primary-800"
                      >
                        + Add Time Slot
                      </button>
                    </div>
                    
                    {newSchedule.timeSlots.map((slot, index) => (
                      <div key={index} className="mb-4 p-4 bg-gray-50 rounded-md border border-gray-200">
                        <div className="flex justify-between items-center mb-3">
                          <h4 className="text-sm font-medium text-gray-900">Time Slot {index + 1}</h4>
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTimeSlot(index)}
                              className="text-sm text-red-600 hover:text-red-800"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Start Time <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="time"
                              required
                              className="input-field"
                              value={slot.startTime}
                              onChange={(e) => handleTimeSlotChange(index, 'startTime', e.target.value)}
                            />
                          </div>
                          
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              End Time <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="time"
                              required
                              className="input-field"
                              value={slot.endTime}
                              onChange={(e) => handleTimeSlotChange(index, 'endTime', e.target.value)}
                            />
                          </div>
                          
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Max Appointments
                            </label>
                            <input
                              type="number"
                              min="1"
                              className="input-field"
                              value={slot.maxAppointments}
                              onChange={(e) => handleTimeSlotChange(index, 'maxAppointments', e.target.value)}
                            />
                          </div>
                          
                          <div className="flex items-center pt-6">
                            <input
                              type="checkbox"
                              id={`available-${index}`}
                              className="h-4 w-4 text-primary-600"
                              checked={slot.isAvailable}
                              onChange={(e) => handleTimeSlotChange(index, 'isAvailable', e.target.checked)}
                            />
                            <label htmlFor={`available-${index}`} className="ml-2 text-sm text-gray-700">
                              Available for booking
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    {newSchedule.timeSlots.length === 0 && (
                      <button
                        type="button"
                        onClick={handleAddTimeSlot}
                        className="w-full py-2 px-4 border border-dashed border-gray-300 rounded-md text-sm text-gray-500 hover:border-primary-500 hover:text-primary-500 transition-colors duration-150"
                      >
                        + Add Your First Time Slot
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="flex justify-end space-x-4 mt-8">
                  <button
                    type="button"
                    onClick={() => setShowAddScheduleModal(false)}
                    className="btn-outline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || newSchedule.timeSlots.length === 0}
                    className="btn-primary disabled:opacity-50"
                  >
                    {loading ? 'Adding...' : 'Add Schedule'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        
        {/* Edit Schedule Modal */}
        {showEditScheduleModal && selectedSchedule && (
          <div className="modal-overlay animate-fade-in">
            <div className="modal-content animate-bounce-in max-h-screen overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Edit Doctor Schedule</h3>
                  <button
                    onClick={() => {
                      setShowEditScheduleModal(false);
                      setSelectedSchedule(null);
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <form onSubmit={handleUpdateSchedule} className="p-6">
                <div className="bg-gray-50 p-4 mb-6 rounded-md">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-sm font-medium text-gray-700">Doctor:</span>
                      <span className="text-gray-900">
                        {selectedSchedule.doctor?.firstName} {selectedSchedule.doctor?.lastName}
                      </span>
                    </div>
                    
                    <div>
                      <span className="block text-sm font-medium text-gray-700">Day:</span>
                      <span className="text-gray-900">{selectedSchedule.dayOfWeek}</span>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Location <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      value={selectedSchedule.location}
                      onChange={(e) => setSelectedSchedule({
                        ...selectedSchedule, 
                        location: e.target.value
                      })}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <textarea
                      className="input-field"
                      value={selectedSchedule.notes || ''}
                      onChange={(e) => setSelectedSchedule({
                        ...selectedSchedule, 
                        notes: e.target.value
                      })}
                      rows="3"
                    ></textarea>
                  </div>
                  
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="schedule-active"
                      className="h-4 w-4 text-primary-600"
                      checked={selectedSchedule.isActive}
                      onChange={(e) => setSelectedSchedule({
                        ...selectedSchedule, 
                        isActive: e.target.checked
                      })}
                    />
                    <label htmlFor="schedule-active" className="ml-2 text-sm text-gray-700">
                      Active (available for booking)
                    </label>
                  </div>
                  
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-gray-700">
                        Time Slots <span className="text-red-600">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleAddTimeSlotToSelected}
                        className="text-sm text-primary-600 hover:text-primary-800"
                      >
                        + Add Time Slot
                      </button>
                    </div>
                    
                    {selectedSchedule.timeSlots.map((slot, index) => (
                      <div key={index} className="mb-4 p-4 bg-gray-50 rounded-md border border-gray-200">
                        <div className="flex justify-between items-center mb-3">
                          <h4 className="text-sm font-medium text-gray-900">Time Slot {index + 1}</h4>
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTimeSlotFromSelected(index)}
                              className="text-sm text-red-600 hover:text-red-800"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Start Time <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="time"
                              required
                              className="input-field"
                              value={slot.startTime}
                              onChange={(e) => handleSelectedTimeSlotChange(index, 'startTime', e.target.value)}
                            />
                          </div>
                          
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              End Time <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="time"
                              required
                              className="input-field"
                              value={slot.endTime}
                              onChange={(e) => handleSelectedTimeSlotChange(index, 'endTime', e.target.value)}
                            />
                          </div>
                          
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Max Appointments
                            </label>
                            <input
                              type="number"
                              min="1"
                              className="input-field"
                              value={slot.maxAppointments}
                              onChange={(e) => handleSelectedTimeSlotChange(index, 'maxAppointments', e.target.value)}
                            />
                          </div>
                          
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Current Appointments
                            </label>
                            <input
                              type="number"
                              min="0"
                              className="input-field"
                              value={slot.currentAppointments}
                              onChange={(e) => handleSelectedTimeSlotChange(index, 'currentAppointments', e.target.value)}
                            />
                          </div>
                          
                          <div className="col-span-2">
                            <div className="flex items-center pt-2">
                              <input
                                type="checkbox"
                                id={`selected-available-${index}`}
                                className="h-4 w-4 text-primary-600"
                                checked={slot.isAvailable}
                                onChange={(e) => handleSelectedTimeSlotChange(index, 'isAvailable', e.target.checked)}
                              />
                              <label htmlFor={`selected-available-${index}`} className="ml-2 text-sm text-gray-700">
                                Available for booking
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="flex justify-end space-x-4 mt-8">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditScheduleModal(false);
                      setSelectedSchedule(null);
                    }}
                    className="btn-outline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || selectedSchedule.timeSlots.length === 0}
                    className="btn-primary disabled:opacity-50"
                  >
                    {loading ? 'Updating...' : 'Update Schedule'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
