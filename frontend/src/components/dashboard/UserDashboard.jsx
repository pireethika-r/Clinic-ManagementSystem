import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../common/Navbar';
import { usersAPI, appointmentAPI, labAPI } from '../../utils/api';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const UserDashboard = () => {
  console.log('UserDashboard component rendered'); // Debug log
  const { user, loading: authLoading } = useAuth();
  console.log('User from context:', user, 'AuthLoading:', authLoading); // Debug log
  const [activeTab, setActiveTab] = useState('dashboard');
  const [doctors, setDoctors] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [availableTimeSlots, setAvailableTimeSlots] = useState([]);
  
  // Lab test states - moved to top to avoid initialization order issues
  const [labTests, setLabTests] = useState([]);
  const [showLabTestModal, setShowLabTestModal] = useState(false);
  const [selectedLabTest, setSelectedLabTest] = useState(null);
  const [showLabResultModal, setShowLabResultModal] = useState(false);
  const [newLabTest, setNewLabTest] = useState({
    testType: '',
    notes: '',
    urgency: 'routine',
    doctor: ''
  });
  const [labTestFilter, setLabTestFilter] = useState('all');
  
  // Search and filter functionality - moved to top to avoid initialization order issues
  const [appointmentSearchQuery, setAppointmentSearchQuery] = useState('');
  const [labTestSearchQuery, setLabTestSearchQuery] = useState('');
  const [filteredAppointments, setFilteredAppointments] = useState([]);
  const [filteredLabTests, setFilteredLabTests] = useState([]);
  const [activeFilter, setActiveFilter] = useState('all');
  
  // New appointment form state
  const [newAppointment, setNewAppointment] = useState({
    reasonForVisit: '',
    notes: ''
  });

  // Enhanced appointment fetching with retry logic
  const fetchAppointments = async (retryCount = 0) => {
    try {
      console.log('Fetching appointments for user:', user?.id); // Debug log
      const response = await appointmentAPI.getAppointments();
      console.log('Appointments fetched:', response.data); // Debug log
      setAppointments(response.data || []);
      setError(null); // Clear any previous errors
    } catch (err) {
      console.error('Error fetching appointments:', err);
      if (retryCount < 2) {
        // Retry up to 2 times
        setTimeout(() => fetchAppointments(retryCount + 1), 1000);
      } else {
        setError('Failed to fetch your appointments. Please try refreshing the page.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      setDoctorsLoading(true);
      console.log('Fetching doctors...'); // Debug log
      const token = localStorage.getItem('token');
      console.log('Auth token available:', !!token); // Debug log
      console.log('Token preview:', token?.substring(0, 20) + '...'); // Debug log
      console.log('User object:', user); // Debug log
      const response = await usersAPI.getDoctors();
      console.log('Doctors response:', response); // Debug log - full response
      console.log('Doctors data:', response.data); // Debug log
      console.log('Number of doctors:', response.data?.length); // Debug log
      
      if (response.data && Array.isArray(response.data)) {
        setDoctors(response.data);
        console.log('Doctors set successfully:', response.data.length, 'doctors'); // Debug log
      } else {
        console.warn('Invalid doctors data received:', response.data);
        setDoctors([]);
      }
    } catch (err) {
      console.error('Error fetching doctors:', err);
      console.error('Error response:', err.response?.data); // Debug log
      console.error('Error status:', err.response?.status); // Debug log
      // Don't set global error for doctors, use separate error handling
      console.error('Failed to fetch doctors. Please try again later.');
      setDoctors([]); // Set empty array on error
    } finally {
      setDoctorsLoading(false);
    }
  };

  useEffect(() => {
    console.log('useEffect triggered, user:', user); // Debug log
    
    // Only fetch data if user is available
    if (!user || !user.id) {
      console.log('User not available or no user ID, returning'); // Debug log
      return;
    }
    
    console.log('User available, fetching data for:', user.id); // Debug log
    
    fetchDoctors();
    fetchAppointments();
    
    // Set up event listener for auth changes
    const handleAuthChange = (event) => {
      console.log('Auth change event:', event.detail); // Debug log
      if (event.detail?.action === 'refresh' || event.detail?.action === 'login') {
        fetchAppointments();
      }
    };
    
    window.addEventListener('authChange', handleAuthChange);
    
    // Clean up event listener
    return () => {
      window.removeEventListener('authChange', handleAuthChange);
    };
  }, [user]); // Add user as dependency to re-run when user data is available

  // Filter appointments based on search query
  useEffect(() => {
    if (!appointments) return;
    
    let filtered = appointments;
    
    if (appointmentSearchQuery.trim()) {
      filtered = appointments.filter(appointment => {
        const doctorName = getDoctorName(appointment.doctor).toLowerCase();
        const reason = appointment.reasonForVisit?.toLowerCase() || '';
        const status = appointment.status?.toLowerCase() || '';
        const searchTerm = appointmentSearchQuery.toLowerCase();
        
        return doctorName.includes(searchTerm) || 
               reason.includes(searchTerm) || 
               status.includes(searchTerm);
      });
    }
    
    setFilteredAppointments(filtered);
  }, [appointments, appointmentSearchQuery]);

  // Filter lab tests based on search query
  useEffect(() => {
    if (!labTests) return;
    
    let filtered = labTests;
    
    // Filter by status first
    if (labTestFilter !== 'all') {
      filtered = filtered.filter(test => test.status === labTestFilter);
    }
    
    // Then filter by search query
    if (labTestSearchQuery.trim()) {
      filtered = filtered.filter(test => {
        const testType = test.testType?.toLowerCase() || '';
        const status = test.status?.toLowerCase() || '';
        const notes = test.notes?.toLowerCase() || '';
        const searchTerm = labTestSearchQuery.toLowerCase();
        
        return testType.includes(searchTerm) || 
               status.includes(searchTerm) || 
               notes.includes(searchTerm);
      });
    }
    
    setFilteredLabTests(filtered);
  }, [labTests, labTestFilter, labTestSearchQuery]);

  // PDF Generation Function
  const generateLabResultPDF = async (labTest) => {
    if (!labTest || !labTest.results) {
      alert('No results available to generate PDF');
      return;
    }

    try {
      // Create a new jsPDF instance
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      let yPosition = 20;

      // Colors for modern design
      const primaryBlue = [37, 99, 235];
      const lightBlue = [239, 246, 255];
      const darkGray = [55, 65, 81];
      const mediumGray = [107, 114, 128];

      // Header with gradient effect
      pdf.setFillColor(...primaryBlue);
      pdf.rect(0, 0, pageWidth, 35, 'F');
      
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(24);
      pdf.setFont('helvetica', 'bold');
      pdf.text('LABORATORY TEST REPORT', pageWidth / 2, 15, { align: 'center' });
      
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.text('Hosmitel Medical Center - Comprehensive Health Analysis', pageWidth / 2, 25, { align: 'center' });
      yPosition = 50;

      // Patient Information Section with background
      pdf.setFillColor(...lightBlue);
      pdf.rect(15, yPosition - 5, pageWidth - 30, 30, 'F');
      
      pdf.setTextColor(...darkGray);
      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.text('PATIENT INFORMATION', 20, yPosition + 5);
      
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Patient Name: ${user?.firstName} ${user?.lastName}`, 20, yPosition + 13);
      pdf.text(`Email: ${user?.email}`, 20, yPosition + 19);
      pdf.text(`Phone: ${user?.phone || 'N/A'}`, pageWidth / 2 + 10, yPosition + 13);
      pdf.text(`Date of Birth: ${user?.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString() : 'N/A'}`, pageWidth / 2 + 10, yPosition + 19);
      yPosition += 40;

      // Test Information Section
      pdf.setFillColor(248, 250, 252);
      pdf.rect(15, yPosition - 5, pageWidth - 30, 25, 'F');
      
      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.text('TEST INFORMATION', 20, yPosition + 5);
      
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Test Type: ${labTest.testType}`, 20, yPosition + 13);
      pdf.text(`Request Date: ${new Date(labTest.requestDate).toLocaleDateString()}`, 20, yPosition + 19);
      pdf.text(`Completed Date: ${labTest.completedDate ? new Date(labTest.completedDate).toLocaleDateString() : 'Pending'}`, pageWidth / 2 + 10, yPosition + 13);
      pdf.text(`Lab Manager: ${labTest.labManager ? `${labTest.labManager.firstName} ${labTest.labManager.lastName}` : 'Not Assigned'}`, pageWidth / 2 + 10, yPosition + 19);
      yPosition += 35;

      // Vital Signs Section (if available)
      if (labTest.results.vitalSigns && Object.keys(labTest.results.vitalSigns).length > 0) {
        pdf.setFillColor(254, 243, 199); // Light yellow background
        pdf.rect(15, yPosition - 5, pageWidth - 30, 5, 'F');
        
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(...darkGray);
        pdf.text('VITAL SIGNS & MEDICAL RESULTS', 20, yPosition + 5);
        yPosition += 15;

        const vitalSigns = labTest.results.vitalSigns;
        const vitalSignsData = [];
        
        if (vitalSigns.bloodGroup) {
          vitalSignsData.push(['Blood Group', vitalSigns.bloodGroup, '', 'A+, A-, B+, B-, AB+, AB-, O+, O-']);
        }
        if (vitalSigns.hemoglobinPercentage) {
          vitalSignsData.push([
            'Hemoglobin', 
            `${vitalSigns.hemoglobinPercentage}%`, 
            vitalSigns.hemoglobinLevel || 'Normal',
            'Male: 13.8-17.2 g/dL, Female: 12.1-15.1 g/dL'
          ]);
        }
        if (vitalSigns.sugarLevel) {
          const sugarStatus = vitalSigns.sugarLevel > 100 ? 'High' : vitalSigns.sugarLevel < 70 ? 'Low' : 'Normal';
          vitalSignsData.push(['Blood Sugar', `${vitalSigns.sugarLevel} mg/dL`, sugarStatus, '70-100 mg/dL (Fasting)']);
        }
        if (vitalSigns.bloodPressure?.systolic || vitalSigns.bloodPressure?.diastolic) {
          const bpStatus = (vitalSigns.bloodPressure.systolic > 120 || vitalSigns.bloodPressure.diastolic > 80) ? 'High' : 'Normal';
          vitalSignsData.push([
            'Blood Pressure', 
            `${vitalSigns.bloodPressure.systolic || ''}/${vitalSigns.bloodPressure.diastolic || ''} mmHg`,
            bpStatus,
            '<120/80 mmHg (Normal)'
          ]);
        }
        if (vitalSigns.heartRate?.beatsPerMinute) {
          vitalSignsData.push([
            'Heart Rate', 
            `${vitalSigns.heartRate.beatsPerMinute} BPM`,
            vitalSigns.heartRate.level || 'Normal',
            '60-100 BPM (Adults)'
          ]);
        }

        if (vitalSignsData.length > 0) {
          // Draw vital signs table with modern styling
          pdf.setFontSize(10);
          pdf.setFont('helvetica', 'bold');
          pdf.setFillColor(59, 130, 246); // Blue header
          pdf.rect(15, yPosition, pageWidth - 30, 8, 'F');
          
          pdf.setTextColor(255, 255, 255);
          pdf.text('Parameter', 20, yPosition + 5);
          pdf.text('Value', 65, yPosition + 5);
          pdf.text('Status', 105, yPosition + 5);
          pdf.text('Reference Range', 130, yPosition + 5);
          yPosition += 8;

          pdf.setFont('helvetica', 'normal');
          vitalSignsData.forEach((row, index) => {
            // Alternate row colors
            if (index % 2 === 0) {
              pdf.setFillColor(249, 250, 251);
              pdf.rect(15, yPosition, pageWidth - 30, 7, 'F');
            }
            
            pdf.setTextColor(...darkGray);
            pdf.text(row[0], 20, yPosition + 5);
            pdf.setFont('helvetica', 'bold');
            pdf.text(row[1], 65, yPosition + 5);
            
            // Color-code status
            if (row[2]) {
              if (row[2].toLowerCase().includes('high') || row[2].toLowerCase().includes('critical')) {
                pdf.setTextColor(220, 38, 38); // Red
              } else if (row[2].toLowerCase().includes('low')) {
                pdf.setTextColor(245, 158, 11); // Yellow
              } else {
                pdf.setTextColor(34, 197, 94); // Green
              }
              pdf.text(row[2], 105, yPosition + 5);
            }
            
            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(...mediumGray);
            const refText = pdf.splitTextToSize(row[3], 60);
            pdf.text(refText, 130, yPosition + 5);
            
            yPosition += 7;
          });
          yPosition += 10;
        }
      }

      // Summary Section
      if (labTest.results.summary) {
        if (yPosition > pageHeight - 60) {
          pdf.addPage();
          yPosition = 20;
        }
        
        pdf.setFillColor(220, 252, 231); // Light green background
        pdf.rect(15, yPosition - 5, pageWidth - 30, 5, 'F');
        
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(...darkGray);
        pdf.text('SUMMARY', 20, yPosition + 5);
        yPosition += 15;
        
        pdf.setFontSize(11);
        pdf.setFont('helvetica', 'normal');
        const summaryLines = pdf.splitTextToSize(labTest.results.summary, pageWidth - 40);
        pdf.text(summaryLines, 20, yPosition);
        yPosition += summaryLines.length * 6 + 15;
      }

      // Test Parameters (if available)
      if (labTest.results.parameters && labTest.results.parameters.length > 0) {
        if (yPosition > pageHeight - 80) {
          pdf.addPage();
          yPosition = 20;
        }
        
        pdf.setFillColor(254, 242, 242); // Light red background
        pdf.rect(15, yPosition - 5, pageWidth - 30, 5, 'F');
        
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text('DETAILED TEST PARAMETERS', 20, yPosition + 5);
        yPosition += 15;

        // Table header for parameters
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'bold');
        pdf.setFillColor(239, 68, 68); // Red header
        pdf.rect(15, yPosition, pageWidth - 30, 7, 'F');
        
        pdf.setTextColor(255, 255, 255);
        pdf.text('Parameter', 20, yPosition + 4);
        pdf.text('Value', 60, yPosition + 4);
        pdf.text('Unit', 85, yPosition + 4);
        pdf.text('Reference', 110, yPosition + 4);
        pdf.text('Status', 150, yPosition + 4);
        yPosition += 7;

        // Table rows for parameters
        pdf.setFont('helvetica', 'normal');
        labTest.results.parameters.forEach((param, index) => {
          if (yPosition > pageHeight - 30) {
            pdf.addPage();
            yPosition = 20;
          }

          // Alternate row colors
          if (index % 2 === 0) {
            pdf.setFillColor(254, 242, 242);
            pdf.rect(15, yPosition, pageWidth - 30, 7, 'F');
          }

          pdf.setTextColor(...darkGray);
          pdf.text(param.name || '', 20, yPosition + 4);
          pdf.text(param.value || '', 60, yPosition + 4);
          pdf.text(param.unit || '', 85, yPosition + 4);
          pdf.text(param.referenceRange || '', 110, yPosition + 4);
          
          // Color code parameter status
          if (param.status === 'critical') {
            pdf.setTextColor(220, 38, 38); // Red
          } else if (param.status === 'abnormal') {
            pdf.setTextColor(245, 158, 11); // Orange
          } else {
            pdf.setTextColor(34, 197, 94); // Green
          }
          pdf.text(param.status?.toUpperCase() || 'NORMAL', 150, yPosition + 4);
          
          yPosition += 7;
        });
        yPosition += 15;
      }

      // Clinical Interpretation
      if (labTest.results.interpretation) {
        if (yPosition > pageHeight - 50) {
          pdf.addPage();
          yPosition = 20;
        }
        
        pdf.setFillColor(255, 247, 237); // Light orange background
        pdf.rect(15, yPosition - 5, pageWidth - 30, 5, 'F');
        
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(...darkGray);
        pdf.text('CLINICAL INTERPRETATION', 20, yPosition + 5);
        yPosition += 15;
        
        pdf.setFontSize(11);
        pdf.setFont('helvetica', 'normal');
        const interpretationLines = pdf.splitTextToSize(labTest.results.interpretation, pageWidth - 40);
        pdf.text(interpretationLines, 20, yPosition);
        yPosition += interpretationLines.length * 6 + 15;
      }

      // Recommendations
      if (labTest.results.recommendations) {
        if (yPosition > pageHeight - 50) {
          pdf.addPage();
          yPosition = 20;
        }
        
        pdf.setFillColor(236, 253, 245); // Light green background
        pdf.rect(15, yPosition - 5, pageWidth - 30, 5, 'F');
        
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(...darkGray);
        pdf.text('RECOMMENDATIONS', 20, yPosition + 5);
        yPosition += 15;
        
        pdf.setFontSize(11);
        pdf.setFont('helvetica', 'normal');
        const recommendationLines = pdf.splitTextToSize(labTest.results.recommendations, pageWidth - 40);
        pdf.text(recommendationLines, 20, yPosition);
        yPosition += recommendationLines.length * 6 + 20;
      }

      // Footer with modern styling
      pdf.setFillColor(...primaryBlue);
      pdf.rect(0, pageHeight - 25, pageWidth, 25, 'F');
      
      pdf.setFontSize(9);
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'normal');
      pdf.text('This report is generated electronically and is valid without signature.', pageWidth / 2, pageHeight - 18, { align: 'center' });
      pdf.text(`Generated: ${new Date().toLocaleString()} | Hosmitel Medical Center`, pageWidth / 2, pageHeight - 12, { align: 'center' });
      pdf.text('For questions: lab@hosmitel.com | Emergency: +1-800-HOSMITEL', pageWidth / 2, pageHeight - 6, { align: 'center' });

      // Watermark
      pdf.setGState(new pdf.GState({opacity: 0.1}));
      pdf.setTextColor(200, 200, 200);
      pdf.setFontSize(50);
      pdf.text('HOSMITEL', pageWidth / 2, pageHeight / 2, { align: 'center', angle: 45 });

      // Save the PDF with a descriptive name
      const fileName = `${user?.firstName}_${user?.lastName}_Lab_Report_${labTest.testType.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);
      
      alert('Your lab report has been downloaded successfully!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  const handleDoctorSelect = async (doctorId) => {
    setSelectedDoctor(doctorId);
    setSelectedSchedule(null);
    setSelectedTimeSlot(null);
    setAppointmentDate('');
    
    try {
      const doctor = doctors.find(doc => doc._id === doctorId);
      if (doctor) {
        // Fetch doctor's schedules
        const response = await appointmentAPI.getDoctorAvailableSlots(doctorId);
        setSchedules(response.data.schedules || []);
      }
    } catch (err) {
      console.error('Error fetching doctor schedules:', err);
      setError('Failed to fetch doctor schedules. Please try again later.');
    }
  };

  const handleDateSelect = async (date) => {
    setAppointmentDate(date);
    setSelectedTimeSlot(null);
    
    if (!selectedDoctor) return;
    
    try {
      const response = await appointmentAPI.getDoctorAvailableSlots(
        selectedDoctor,
        date
      );
      // Store the schedule ID for later use in appointment creation
      if (response.data.scheduleId) {
        setSelectedSchedule(response.data.scheduleId);
      }
      setAvailableTimeSlots(response.data.timeSlots || []);
    } catch (err) {
      console.error('Error fetching available slots:', err);
      setError('Failed to fetch available time slots. Please try again later.');
      setAvailableTimeSlots([]);
    }
  };

  const handleScheduleSelect = (scheduleId) => {
    setSelectedSchedule(scheduleId);
    setSelectedTimeSlot(null);
    
    const schedule = schedules.find(sch => sch._id === scheduleId);
    if (schedule) {
      // Filter to only show available time slots
      const available = schedule.timeSlots.filter(slot => slot.isAvailable);
      setAvailableTimeSlots(available || []);
    }
  };

  const handleBookAppointment = () => {
    setShowBookingModal(true);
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
      alert('Appointment cancelled successfully');
    } catch (err) {
      console.error('Error cancelling appointment:', err);
      setError('Failed to cancel appointment. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAppointment = async (e) => {
    e.preventDefault();
    
    if (!selectedDoctor || !selectedSchedule || !selectedTimeSlot || !appointmentDate) {
      setError('Please complete all required fields');
      return;
    }
    
    try {
      setLoading(true);
      const appointmentData = {
        doctorId: selectedDoctor,
        scheduleId: selectedSchedule,
        timeSlotIndex: selectedTimeSlot.index !== undefined ? selectedTimeSlot.index : availableTimeSlots.findIndex(slot => slot === selectedTimeSlot),
        date: appointmentDate,
        reasonForVisit: newAppointment.reasonForVisit,
        notes: newAppointment.notes || ''
      };
      
      const response = await appointmentAPI.createAppointment(appointmentData);
      
      // Add the new appointment to the list
      setAppointments([...appointments, response.data]);
      
      // Reset form
      setNewAppointment({
        reasonForVisit: '',
        notes: ''
      });
      setSelectedDoctor(null);
      setSelectedSchedule(null);
      setSelectedTimeSlot(null);
      setAppointmentDate('');
      setShowBookingModal(false);
      
      // Set activeTab to appointments to show the newly created appointment
      setActiveTab('appointments');
      
      alert('Appointment booked successfully!');
    } catch (err) {
      console.error('Error booking appointment:', err);
      setError('Failed to book appointment. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  // Format date for display
  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  // Get doctor name by ID
  const getDoctorName = (doctorId) => {
    const doctor = doctors.find((doc) => doc._id === doctorId);
    return doctor ? `Dr. ${doctor.firstName} ${doctor.lastName}` : '';
  };

  const renderDashboardContent = () => {
    // Calculate dashboard stats
    const upcomingAppointments = appointments.filter(apt => apt.status === 'scheduled').length;
    const completedAppointments = appointments.filter(apt => apt.status === 'completed').length;
    const pendingLabTests = labTests.filter(test => ['requested', 'scheduled', 'in-progress'].includes(test.status)).length;
    const completedLabTests = labTests.filter(test => test.status === 'completed').length;

    return (
      <>
        {/* Welcome Header with Animation */}
        <div className="mb-8 animate-fade-in">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-8 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold mb-2">
                  Welcome back, {user?.firstName}! 👋
                </h1>
                <p className="text-blue-100 text-lg">
                  Here's your health overview for today
                </p>
              </div>
              <div className="hidden md:block">
                <div className="bg-white bg-opacity-20 rounded-lg p-4">
                  <div className="text-2xl font-bold">
                    {new Date().toLocaleDateString('en-US', { 
                      weekday: 'short', 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                  </div>
                  <div className="text-sm opacity-90">Today</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="stat-card bg-gradient-to-br from-green-50 to-emerald-100 border-green-200 hover:shadow-lg transform hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-600 text-sm font-medium">Upcoming Appointments</p>
                <p className="text-2xl font-bold text-green-700">{upcomingAppointments}</p>
              </div>
              <div className="bg-green-200 p-3 rounded-full">
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="stat-card bg-gradient-to-br from-blue-50 to-cyan-100 border-blue-200 hover:shadow-lg transform hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-600 text-sm font-medium">Completed Visits</p>
                <p className="text-2xl font-bold text-blue-700">{completedAppointments}</p>
              </div>
              <div className="bg-blue-200 p-3 rounded-full">
                <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="stat-card bg-gradient-to-br from-yellow-50 to-orange-100 border-yellow-200 hover:shadow-lg transform hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-600 text-sm font-medium">Pending Lab Tests</p>
                <p className="text-2xl font-bold text-yellow-700">{pendingLabTests}</p>
              </div>
              <div className="bg-yellow-200 p-3 rounded-full">
                <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="stat-card bg-gradient-to-br from-purple-50 to-pink-100 border-purple-200 hover:shadow-lg transform hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-600 text-sm font-medium">Lab Results</p>
                <p className="text-2xl font-bold text-purple-700">{completedLabTests}</p>
              </div>
              <div className="bg-purple-200 p-3 rounded-full">
                <svg className="h-6 w-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </div>
        </div>
        
        {/* Quick Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Profile Card */}
          <div className="activity-card group">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <div className="bg-gradient-to-br from-indigo-100 to-purple-200 p-3 rounded-lg group-hover:scale-110 transition-transform duration-300">
                  <svg className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">My Profile</h3>
                  <p className="text-sm text-gray-600">Manage personal information</p>
                </div>
              </div>
              <svg className="h-5 w-5 text-gray-400 group-hover:text-indigo-600 transition-colors duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
            <button
              onClick={() => window.location.href = '/profile'}
              className="gradient-button w-full"
            >
              View Profile
            </button>
          </div>

          {/* Appointments Card */}
          <div className="activity-card group">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <div className="bg-gradient-to-br from-green-100 to-emerald-200 p-3 rounded-lg group-hover:scale-110 transition-transform duration-300">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Appointments</h3>
                  <p className="text-sm text-gray-600">Book and manage visits</p>
                </div>
              </div>
              <svg className="h-5 w-5 text-gray-400 group-hover:text-green-600 transition-colors duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
            <button
              onClick={() => setActiveTab('appointments')}
              className="gradient-button w-full"
            >
              View Appointments
            </button>
          </div>

          {/* Lab Tests Card */}
          <div className="activity-card group">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <div className="bg-gradient-to-br from-blue-100 to-cyan-200 p-3 rounded-lg group-hover:scale-110 transition-transform duration-300">
                  <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Lab Tests</h3>
                  <p className="text-sm text-gray-600">Request and view results</p>
                </div>
              </div>
              <svg className="h-5 w-5 text-gray-400 group-hover:text-blue-600 transition-colors duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
            <button
              onClick={() => setActiveTab('lab-tests')}
              className="gradient-button w-full"
            >
              View Lab Tests
            </button>
          </div>
        </div>

        {/* Recent Appointments Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Upcoming Appointments */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-semibold text-white">Your Upcoming Appointments</h2>
                  <button
                    onClick={() => setActiveTab('book')}
                    className="bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 flex items-center gap-2"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Book New
                  </button>
                </div>
              </div>
              
              <div className="p-6">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <span className="ml-3 text-gray-600">Loading appointments...</span>
                  </div>
                ) : appointments.filter(apt => apt.status === 'scheduled').length > 0 ? (
                  <div className="space-y-4">
                    {appointments
                      ?.filter(apt => apt.status === 'scheduled')
                      .slice(0, 3)
                      .map((appointment, index) => (
                        <div key={appointment._id} className={`bg-gradient-to-r from-gray-50 to-blue-50 border border-blue-100 rounded-lg p-4 hover:shadow-md transition-all duration-300 animate-slide-up`} style={{animationDelay: `${index * 100}ms`}}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                              <div className="bg-blue-100 p-3 rounded-full">
                                <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                              </div>
                              <div>
                                <p className="text-lg font-semibold text-gray-900">
                                  {getDoctorName(appointment.doctor)}
                                </p>
                                <p className="text-sm text-blue-600 font-medium">
                                  {formatDate(appointment.date)} • {appointment.timeSlot.startTime} - {appointment.timeSlot.endTime}
                                </p>
                                <p className="text-sm text-gray-600 mt-1">
                                  <span className="font-medium">Reason:</span> {appointment.reasonForVisit}
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-medium">
                                Scheduled
                              </span>
                            </div>
                          </div>
                        </div>
                      ))
                    }
                    {appointments.filter(apt => apt.status === 'scheduled').length > 3 && (
                      <div className="text-center pt-4">
                        <button
                          onClick={() => setActiveTab('appointments')}
                          className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center justify-center gap-2 mx-auto"
                        >
                          View All Appointments
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="bg-gray-100 rounded-full p-6 mx-auto w-fit mb-4">
                      <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No upcoming appointments</h3>
                    <p className="text-gray-600 mb-4">Schedule your next visit with our healthcare professionals</p>
                    <button
                      onClick={() => setActiveTab('book')}
                      className="gradient-button"
                    >
                      Book Your First Appointment
                    </button>
                    {error && (
                      <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
                        {error}
                        <button 
                          onClick={() => fetchAppointments()}
                          className="ml-2 font-semibold underline hover:no-underline"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Health Tips Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-green-500 to-teal-600 px-6 py-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  Health Tips
                </h3>
              </div>
              <div className="p-6 space-y-4">
                <div className="bg-green-50 border-l-4 border-green-400 p-4 rounded">
                  <h4 className="font-semibold text-green-800 mb-2">Stay Hydrated</h4>
                  <p className="text-sm text-green-700">Drink at least 8 glasses of water daily to maintain optimal health.</p>
                </div>
                <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
                  <h4 className="font-semibold text-blue-800 mb-2">Regular Exercise</h4>
                  <p className="text-sm text-blue-700">Aim for 30 minutes of moderate exercise at least 5 days a week.</p>
                </div>
                <div className="bg-purple-50 border-l-4 border-purple-400 p-4 rounded">
                  <h4 className="font-semibold text-purple-800 mb-2">Quality Sleep</h4>
                  <p className="text-sm text-purple-700">Get 7-9 hours of quality sleep each night for better health.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="mt-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Quick Information</h2>
          <div className="bg-gray-50 rounded-lg p-4">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="mt-1 text-sm text-gray-900">{user?.email}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Phone</dt>
                <dd className="mt-1 text-sm text-gray-900">{user?.phone}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Role</dt>
                <dd className="mt-1 text-sm text-gray-900 capitalize">{user?.role}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Member Since</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </>
    );
  };

  const renderAppointmentsContent = () => {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Your Appointments</h1>
          <button
            onClick={() => setActiveTab('book')}
            className="btn-primary"
          >
            Book New Appointment
          </button>
        </div>

        {/* Search Bar for Appointments */}
        <div className="mb-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Search appointments by doctor, reason, or status..."
              value={appointmentSearchQuery}
              onChange={(e) => setAppointmentSearchQuery(e.target.value)}
              className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Appointment Filters */}
        <div className="flex space-x-2 mb-6">
          <button
            className={`px-4 py-2 text-sm rounded-md ${
              activeFilter === 'all' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setActiveFilter('all')}
          >
            All
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md ${
              activeFilter === 'scheduled' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setActiveFilter('scheduled')}
          >
            Upcoming
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md ${
              activeFilter === 'completed' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setActiveFilter('completed')}
          >
            Completed
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md ${
              activeFilter === 'cancelled' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setActiveFilter('cancelled')}
          >
            Cancelled
          </button>
        </div>

        {/* Appointments List */}
        <div className="bg-white shadow-lg rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-gray-600">Loading appointments...</span>
            </div>
          ) : filteredAppointments.filter(apt => activeFilter === 'all' || apt.status === activeFilter).length > 0 ? (
            <div className="divide-y divide-gray-100">
              {filteredAppointments
                .filter(apt => activeFilter === 'all' || apt.status === activeFilter)
                .map((appointment, index) => (
                  <div key={appointment._id} className={`p-6 hover:bg-gray-50 transition-all duration-300 animate-slide-up`} style={{animationDelay: `${index * 50}ms`}}>
                    <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center">
                      <div className="flex items-start space-x-4 mb-4 lg:mb-0">
                        <div className={`flex-shrink-0 h-12 w-12 rounded-full flex items-center justify-center ${
                          appointment.status === 'scheduled' ? 'bg-green-100' :
                          appointment.status === 'completed' ? 'bg-blue-100' :
                          'bg-red-100'
                        }`}>
                          <svg className={`h-6 w-6 ${
                            appointment.status === 'scheduled' ? 'text-green-600' :
                            appointment.status === 'completed' ? 'text-blue-600' :
                            'text-red-600'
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
                              'bg-red-100 text-red-700'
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
                              <span>{appointment.timeSlot.startTime} - {appointment.timeSlot.endTime}</span>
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
                          <>
                            <button className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors duration-200 text-sm font-medium">
                              Reschedule
                            </button>
                            <button
                              onClick={() => handleCancelAppointment(appointment._id)}
                              className="px-4 py-2 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors duration-200 text-sm font-medium"
                              disabled={loading}
                            >
                              {loading ? 'Cancelling...' : 'Cancel'}
                            </button>
                          </>
                        )}
                        {appointment.status === 'completed' && (
                          <button className="px-4 py-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors duration-200 text-sm font-medium">
                            View Report
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              }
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
                  onClick={() => setActiveTab('book')}
                  className="gradient-button"
                >
                  Book Your First Appointment
                </button>
              )}
            </div>
          )}
        </div>
      </>
    );
  };

  const renderBookAppointmentContent = () => {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Book an Appointment</h1>
          <button
            onClick={() => setActiveTab('appointments')}
            className="btn-secondary"
          >
            View Your Appointments
          </button>
        </div>

        <div className="bg-white shadow-lg rounded-xl overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4">
            <h2 className="text-xl font-semibold text-white">Available Doctors</h2>
            <p className="text-blue-100 text-sm mt-1">Choose a doctor to schedule your appointment</p>
          </div>
          
          <div className="p-6">
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg animate-fade-in">
                <div className="flex items-center justify-between">
                  <span>{error}</span>
                  <button
                    className="text-red-500 hover:text-red-700 font-bold text-xl"
                    onClick={() => setError(null)}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}
            
            {doctorsLoading ? (
              <div className="flex justify-center items-center py-16">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Loading doctors...</p>
                </div>
              </div>
            ) : doctors.length === 0 ? (
              <div className="text-center py-16">
                <div className="bg-gray-100 rounded-full p-6 mx-auto w-fit mb-4">
                  <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No doctors available</h3>
                <p className="text-gray-600 mb-6">Please try again later or contact support</p>
                <button
                  onClick={fetchDoctors}
                  className="gradient-button"
                >
                  Retry Loading Doctors
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {doctors.map((doctor, index) => (
                  <div
                    key={doctor._id}
                    onClick={() => handleDoctorSelect(doctor._id)}
                    className={`relative p-6 border-2 rounded-xl cursor-pointer transition-all duration-300 hover:shadow-lg hover:-translate-y-1 animate-slide-up ${
                      selectedDoctor === doctor._id
                        ? 'border-blue-500 bg-blue-50 shadow-lg transform -translate-y-1'
                        : 'border-gray-200 hover:border-blue-300 bg-white'
                    }`}
                    style={{animationDelay: `${index * 100}ms`}}
                  >
                    {selectedDoctor === doctor._id && (
                      <div className="absolute top-3 right-3">
                        <svg className="h-6 w-6 text-blue-500" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                    )}
                    
                    <div className="flex flex-col items-center text-center">
                      <div className={`h-16 w-16 rounded-full flex items-center justify-center mb-4 ${
                        selectedDoctor === doctor._id ? 'bg-blue-200' : 'bg-gradient-to-br from-blue-100 to-purple-100'
                      }`}>
                        <svg className={`h-8 w-8 ${
                          selectedDoctor === doctor._id ? 'text-blue-600' : 'text-blue-500'
                        }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        Dr. {doctor.firstName} {doctor.lastName}
                      </h3>
                      <p className="text-sm text-blue-600 font-medium mb-2">
                        {doctor.specialization || 'General Medicine'}
                      </p>
                      <p className="text-xs text-gray-500 mb-3">
                        {doctor.department}
                      </p>
                      
                      <div className="flex items-center justify-center space-x-4 text-xs text-gray-500">
                        <div className="flex items-center">
                          <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          Available
                        </div>
                        <div className="flex items-center">
                          <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Book Now
                        </div>
                      </div>
                    </div>
                  </div>
                ))
                }
              </div>
            )}
            
            {selectedDoctor && (
              <div className="mt-8 bg-gray-50 rounded-xl p-6 animate-slide-up">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-blue-100 p-2 rounded-lg">
                    <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h2 className="text-xl font-semibold text-gray-900">Select Appointment Date</h2>
                </div>
                <div className="bg-white rounded-lg p-4 shadow-sm">
                  <input
                    type="date"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg"
                    min={new Date().toISOString().split('T')[0]}
                    value={appointmentDate}
                    onChange={(e) => handleDateSelect(e.target.value)}
                  />
                </div>
              </div>
            )}
            
            {selectedDoctor && appointmentDate && (
              <div className="mt-8 bg-gray-50 rounded-xl p-6 animate-slide-up">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h2 className="text-xl font-semibold text-gray-900">Available Time Slots</h2>
                </div>
                
                {availableTimeSlots.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {availableTimeSlots.map((slot, index) => (
                      <div
                        key={slot.index !== undefined ? slot.index : index}
                        onClick={() => setSelectedTimeSlot({...slot, index: slot.index !== undefined ? slot.index : index})}
                        className={`relative p-4 border-2 rounded-xl cursor-pointer text-center transition-all duration-300 hover:shadow-md hover:-translate-y-1 ${
                          selectedTimeSlot && selectedTimeSlot.startTime === slot.startTime && selectedTimeSlot.endTime === slot.endTime
                            ? 'border-green-500 bg-green-50 shadow-lg transform -translate-y-1'
                            : 'border-gray-200 bg-white hover:border-green-300'
                        }`}
                      >
                        {selectedTimeSlot && selectedTimeSlot.startTime === slot.startTime && selectedTimeSlot.endTime === slot.endTime && (
                          <div className="absolute top-2 right-2">
                            <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                        )}
                        
                        <div className="flex flex-col items-center">
                          <div className={`p-2 rounded-lg mb-2 ${
                            selectedTimeSlot && selectedTimeSlot.startTime === slot.startTime && selectedTimeSlot.endTime === slot.endTime
                              ? 'bg-green-200'
                              : 'bg-gray-100'
                          }`}>
                            <svg className={`h-4 w-4 ${
                              selectedTimeSlot && selectedTimeSlot.startTime === slot.startTime && selectedTimeSlot.endTime === slot.endTime
                                ? 'text-green-600'
                                : 'text-gray-500'
                            }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <p className="font-semibold text-gray-900 text-sm">
                            {slot.startTime}
                          </p>
                          <p className="text-xs text-gray-600">
                            to {slot.endTime}
                          </p>
                        </div>
                      </div>
                    ))
                    }
                  </div>
                ) : (
                  <div className="text-center py-12 bg-white rounded-lg">
                    <div className="bg-gray-100 rounded-full p-6 mx-auto w-fit mb-4">
                      <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Available Slots</h3>
                    <p className="text-gray-600">Please select a different date</p>
                  </div>
                )}
              </div>
            )}
            
            {selectedDoctor && appointmentDate && selectedTimeSlot && (
              <div className="mt-8 bg-gray-50 rounded-xl p-6 animate-slide-up">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-purple-100 p-2 rounded-lg">
                    <svg className="h-5 w-5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <h2 className="text-xl font-semibold text-gray-900">Appointment Details</h2>
                </div>

                {/* Appointment Summary */}
                <div className="bg-white rounded-lg p-6 mb-6 shadow-sm">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Appointment Summary</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                      <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <div>
                        <p className="text-sm text-blue-600 font-medium">Doctor</p>
                        <p className="text-gray-900 font-semibold">{getDoctorName(selectedDoctor)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                      <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <div>
                        <p className="text-sm text-green-600 font-medium">Date</p>
                        <p className="text-gray-900 font-semibold">{formatDate(appointmentDate)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
                      <svg className="h-5 w-5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div>
                        <p className="text-sm text-purple-600 font-medium">Time</p>
                        <p className="text-gray-900 font-semibold">{selectedTimeSlot.startTime} - {selectedTimeSlot.endTime}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-orange-50 rounded-lg">
                      <svg className="h-5 w-5 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <div>
                        <p className="text-sm text-orange-600 font-medium">Status</p>
                        <p className="text-gray-900 font-semibold">Ready to Book</p>
                      </div>
                    </div>
                  </div>
                </div>
                
                <form onSubmit={handleSubmitAppointment} className="bg-white rounded-lg p-6 shadow-sm">
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Reason for Visit <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                        value={newAppointment.reasonForVisit}
                        onChange={(e) => setNewAppointment({...newAppointment, reasonForVisit: e.target.value})}
                        placeholder="Briefly describe the reason for your appointment"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Additional Notes
                      </label>
                      <textarea
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                        value={newAppointment.notes}
                        onChange={(e) => setNewAppointment({...newAppointment, notes: e.target.value})}
                        placeholder="Any additional information you'd like to share with the doctor"
                        rows="4"
                      ></textarea>
                    </div>
                  </div>
                  
                  <div className="flex justify-center mt-8">
                    <button
                      type="submit"
                      disabled={loading}
                      className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-8 rounded-lg shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:hover:shadow-lg flex items-center gap-3"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                          Booking Appointment...
                        </>
                      ) : (
                        <>
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          Confirm Appointment
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </>
    );
  };

  // State for appointment filters
  


  // Fetch lab tests
  useEffect(() => {
    const fetchLabTests = async () => {
      try {
        const response = await labAPI.getLabTests();
        setLabTests(response.data);
      } catch (err) {
        console.error('Error fetching lab tests:', err);
        setError('Failed to fetch your lab tests. Please try again later.');
      }
    };
    
    if (activeTab === 'lab-tests') {
      fetchLabTests();
    }
  }, [activeTab]);

  const handleLabTestSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      const response = await labAPI.createLabTest(newLabTest);
      
      // Add the new lab test to the list
      setLabTests([...labTests, response.data]);
      
      // Reset form
      setNewLabTest({
        testType: '',
        notes: '',
        urgency: 'routine',
        doctor: ''
      });
      
      setShowLabTestModal(false);
      alert('Lab test request submitted successfully!');
    } catch (err) {
      console.error('Error submitting lab test request:', err);
      setError('Failed to submit lab test request. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelLabTest = async (testId) => {
    if (!window.confirm('Are you sure you want to cancel this lab test request?')) {
      return;
    }
    
    try {
      setLoading(true);
      await labAPI.cancelLabTest(testId);
      
      // Update the lab tests list
      setLabTests(
        labTests.map((test) =>
          test._id === testId ? { ...test, status: 'cancelled' } : test
        )
      );
      alert('Lab test request cancelled successfully');
    } catch (err) {
      console.error('Error cancelling lab test request:', err);
      setError('Failed to cancel lab test request. Please try again later.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleDeleteLabTest = async (testId) => {
    if (!window.confirm('Are you sure you want to delete this lab test request? This action cannot be undone.')) {
      return;
    }
    
    try {
      setLoading(true);
      await labAPI.deleteLabTest(testId);
      
      // Remove the deleted test from the state
      setLabTests(labTests.filter(test => test._id !== testId));
      
      // Also update filtered lab tests if they exist
      if (filteredLabTests.length > 0) {
        setFilteredLabTests(filteredLabTests.filter(test => test._id !== testId));
      }
      
      alert('Lab test request deleted successfully');
    } catch (err) {
      console.error('Error deleting lab test request:', err);
      setError('Failed to delete lab test request. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const renderLabTestsContent = () => {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Lab Tests</h1>
          <button
            onClick={() => setShowLabTestModal(true)}
            className="btn-primary"
          >
            Request Lab Test
          </button>
        </div>

        {/* Search Bar for Lab Tests */}
        <div className="mb-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Search lab tests by type, status, or notes..."
              value={labTestSearchQuery}
              onChange={(e) => setLabTestSearchQuery(e.target.value)}
              className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Lab Test Filters */}
        <div className="flex space-x-2 mb-6 overflow-x-auto pb-2">
          <button
            className={`px-4 py-2 text-sm rounded-md whitespace-nowrap ${
              labTestFilter === 'all' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setLabTestFilter('all')}
          >
            All
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md whitespace-nowrap ${
              labTestFilter === 'requested' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setLabTestFilter('requested')}
          >
            Requested
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md whitespace-nowrap ${
              labTestFilter === 'scheduled' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setLabTestFilter('scheduled')}
          >
            Scheduled
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md whitespace-nowrap ${
              labTestFilter === 'completed' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setLabTestFilter('completed')}
          >
            Completed
          </button>
          <button
            className={`px-4 py-2 text-sm rounded-md whitespace-nowrap ${
              labTestFilter === 'cancelled' 
                ? 'bg-primary-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={() => setLabTestFilter('cancelled')}
          >
            Cancelled
          </button>
        </div>

        {/* Lab Tests List */}
        <div className="bg-white shadow overflow-hidden rounded-md">
          {loading ? (
            <div className="p-4 text-center text-gray-500">Loading lab tests...</div>
          ) : filteredLabTests.length > 0 ? (
            <ul className="divide-y divide-gray-200">
              {filteredLabTests.map(test => (
                  <li key={test._id} className="px-6 py-5">
                    <div className="flex flex-col sm:flex-row sm:justify-between">
                      <div className="mb-4 sm:mb-0">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                          </div>
                          <div className="ml-4">
                            <p className="text-sm font-medium text-blue-600">
                              {test.testType}
                            </p>
                            <p className="text-sm text-gray-900 mt-1">
                              Requested on: {new Date(test.requestDate).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        
                        <div className="mt-2 ml-14">
                          {test.doctor && (
                            <p className="text-sm text-gray-600">
                              <span className="font-medium">Referring Doctor:</span> {getDoctorName(test.doctor)}
                            </p>
                          )}
                          {test.notes && (
                            <p className="text-sm text-gray-600 mt-1">
                              <span className="font-medium">Notes:</span> {test.notes}
                            </p>
                          )}
                          <p className="text-sm text-gray-600 mt-1">
                            <span className="font-medium">Urgency:</span>{' '}
                            <span className={`capitalize ${
                              test.urgency === 'emergency' ? 'text-red-600' : 
                              test.urgency === 'urgent' ? 'text-orange-500' : 
                              'text-gray-600'
                            }`}>
                              {test.urgency}
                            </span>
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-start sm:items-end space-y-2">
                        <span className={`px-3 py-1 rounded-full text-xs 
                          ${test.status === 'requested' || test.status === 'scheduled' ? 'bg-yellow-100 text-yellow-800' : 
                            test.status === 'completed' ? 'bg-green-100 text-green-800' : 
                            test.status === 'in-progress' || test.status === 'sample-collected' ? 'bg-blue-100 text-blue-800' :
                            'bg-red-100 text-red-800'} 
                          capitalize`}
                        >
                          {test.status}
                        </span>
                        
                        {(test.status === 'requested' || test.status === 'scheduled') && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <button
                              onClick={() => handleCancelLabTest(test._id)}
                              className="text-sm text-red-600 hover:text-red-800"
                              disabled={loading}
                            >
                              Cancel Request
                            </button>
                            <button
                              onClick={() => handleDeleteLabTest(test._id)}
                              className="text-sm text-red-600 hover:text-red-800 flex items-center gap-1"
                              disabled={loading}
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              Delete
                            </button>
                          </div>
                        )}
                        
                        {test.status === 'completed' && test.results && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <button
                              onClick={() => {
                                setSelectedLabTest(test);
                                setShowLabResultModal(true);
                              }}
                              className="text-sm text-primary-600 hover:text-primary-800"
                            >
                              View Results
                            </button>
                            <button
                              onClick={() => generateLabResultPDF(test)}
                              className="text-sm text-green-600 hover:text-green-800 flex items-center gap-1"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                              Download PDF
                            </button>
                          </div>
                        )}
                        
                        {test.reportFile && test.status === 'completed' && (
                          <a
                            href={test.reportFile}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:text-blue-800"
                          >
                            View Report File
                          </a>
                        )}
                      </div>
                    </div>
                  </li>
                ))
              }
            </ul>
          ) : (
            <div className="p-4 text-center text-gray-500">
              {labTestSearchQuery ? 'No lab tests match your search.' : 'No lab test requests found'}
            </div>
          )}
        </div>

        {/* Lab Test Request Modal */}
        {showLabTestModal && (
          <div className="modal-overlay animate-fade-in">
            <div className="modal-content animate-bounce-in">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Request Lab Test</h3>
                  <button
                    onClick={() => setShowLabTestModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <form onSubmit={handleLabTestSubmit} className="p-6">
                <div className="grid grid-cols-1 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Test Type <span className="text-red-600">*</span>
                    </label>
                    <select
                      required
                      className="input-field"
                      value={newLabTest.testType}
                      onChange={(e) => setNewLabTest({...newLabTest, testType: e.target.value})}
                    >
                      <option value="">Select Test Type</option>
                      <option value="Blood Test">Blood Test</option>
                      <option value="Urine Test">Urine Test</option>
                      <option value="X-Ray">X-Ray</option>
                      <option value="CT Scan">CT Scan</option>
                      <option value="MRI">MRI</option>
                      <option value="Ultrasound">Ultrasound</option>
                      <option value="ECG">ECG</option>
                      <option value="Biopsy">Biopsy</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Referring Doctor (optional)
                    </label>
                    <select
                      className="input-field"
                      value={newLabTest.doctor}
                      onChange={(e) => setNewLabTest({...newLabTest, doctor: e.target.value})}
                    >
                      <option value="">Select Doctor</option>
                      {doctors.map((doctor) => (
                        <option key={doctor._id} value={doctor._id}>
                          Dr. {doctor.firstName} {doctor.lastName} ({doctor.specialization || 'No specialization'})
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Urgency
                    </label>
                    <select
                      className="input-field"
                      value={newLabTest.urgency}
                      onChange={(e) => setNewLabTest({...newLabTest, urgency: e.target.value})}
                    >
                      <option value="routine">Routine</option>
                      <option value="urgent">Urgent</option>
                      <option value="emergency">Emergency</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Notes
                    </label>
                    <textarea
                      className="input-field"
                      value={newLabTest.notes}
                      onChange={(e) => setNewLabTest({...newLabTest, notes: e.target.value})}
                      placeholder="Any additional information about your request"
                      rows="3"
                    ></textarea>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-4 mt-8">
                  <button
                    type="button"
                    onClick={() => setShowLabTestModal(false)}
                    className="btn-outline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary"
                  >
                    {loading ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Lab Results Modal */}
        {showLabResultModal && selectedLabTest && selectedLabTest.results && (
          <div className="modal-overlay animate-fade-in">
            <div className="modal-content animate-bounce-in max-w-4xl">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Lab Test Results - {selectedLabTest.testType}
                  </h3>
                  <button
                    onClick={() => {
                      setShowLabResultModal(false);
                      setSelectedLabTest(null);
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <div className="p-6 max-h-96 overflow-y-auto">
                {/* Test Information */}
                <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-700">Test Type:</p>
                      <p className="text-sm text-gray-900">{selectedLabTest.testType}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Request Date:</p>
                      <p className="text-sm text-gray-900">
                        {new Date(selectedLabTest.requestDate).toLocaleDateString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Completed Date:</p>
                      <p className="text-sm text-gray-900">
                        {selectedLabTest.completedDate 
                          ? new Date(selectedLabTest.completedDate).toLocaleDateString()
                          : 'N/A'
                        }
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Lab Manager:</p>
                      <p className="text-sm text-gray-900">
                        {selectedLabTest.labManager 
                          ? `${selectedLabTest.labManager.firstName} ${selectedLabTest.labManager.lastName}`
                          : 'N/A'
                        }
                      </p>
                    </div>
                  </div>
                </div>

                {/* Summary */}
                {selectedLabTest.results.summary && (
                  <div className="mb-6">
                    <h4 className="text-md font-semibold text-gray-900 mb-2">Summary</h4>
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm text-gray-800">{selectedLabTest.results.summary}</p>
                    </div>
                  </div>
                )}

                {/* Test Parameters */}
                {selectedLabTest.results.parameters && selectedLabTest.results.parameters.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-md font-semibold text-gray-900 mb-3">Test Parameters</h4>
                    <div className="overflow-x-auto">
                      <table className="min-w-full border border-gray-200 rounded-lg">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                              Parameter
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                              Value
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                              Unit
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                              Reference Range
                            </th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {selectedLabTest.results.parameters.map((param, index) => (
                            <tr key={index} className="hover:bg-gray-50">
                              <td className="px-4 py-2 text-sm font-medium text-gray-900">
                                {param.name}
                              </td>
                              <td className="px-4 py-2 text-sm text-gray-900">
                                {param.value}
                              </td>
                              <td className="px-4 py-2 text-sm text-gray-500">
                                {param.unit}
                              </td>
                              <td className="px-4 py-2 text-sm text-gray-500">
                                {param.referenceRange}
                              </td>
                              <td className="px-4 py-2">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                  param.status === 'normal' ? 'bg-green-100 text-green-800' :
                                  param.status === 'abnormal' ? 'bg-yellow-100 text-yellow-800' :
                                  param.status === 'critical' ? 'bg-red-100 text-red-800' :
                                  'bg-gray-100 text-gray-800'
                                }`}>
                                  {param.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Vital Signs */}
                {selectedLabTest.results.vitalSigns && Object.keys(selectedLabTest.results.vitalSigns).length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-md font-semibold text-gray-900 mb-3">Vital Signs & Medical Results</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {selectedLabTest.results.vitalSigns.bloodGroup && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="text-sm font-semibold text-red-800">Blood Group</h5>
                              <p className="text-2xl font-bold text-red-600">{selectedLabTest.results.vitalSigns.bloodGroup}</p>
                            </div>
                            <div className="bg-red-200 p-2 rounded-full">
                              <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {(selectedLabTest.results.vitalSigns.hemoglobinPercentage || selectedLabTest.results.vitalSigns.hemoglobinLevel) && (
                        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="text-sm font-semibold text-purple-800">Hemoglobin</h5>
                              <p className="text-xl font-bold text-purple-600">
                                {selectedLabTest.results.vitalSigns.hemoglobinPercentage && `${selectedLabTest.results.vitalSigns.hemoglobinPercentage}%`}
                              </p>
                              {selectedLabTest.results.vitalSigns.hemoglobinLevel && (
                                <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium mt-1 ${
                                  selectedLabTest.results.vitalSigns.hemoglobinLevel === 'Normal' ? 'bg-green-100 text-green-800' :
                                  selectedLabTest.results.vitalSigns.hemoglobinLevel === 'High' ? 'bg-red-100 text-red-800' :
                                  'bg-yellow-100 text-yellow-800'
                                }`}>
                                  {selectedLabTest.results.vitalSigns.hemoglobinLevel}
                                </span>
                              )}
                            </div>
                            <div className="bg-purple-200 p-2 rounded-full">
                              <svg className="h-6 w-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {selectedLabTest.results.vitalSigns.sugarLevel && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="text-sm font-semibold text-yellow-800">Sugar Level</h5>
                              <p className="text-xl font-bold text-yellow-600">{selectedLabTest.results.vitalSigns.sugarLevel} mg/dL</p>
                            </div>
                            <div className="bg-yellow-200 p-2 rounded-full">
                              <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {(selectedLabTest.results.vitalSigns.bloodPressure?.systolic || selectedLabTest.results.vitalSigns.bloodPressure?.diastolic) && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="text-sm font-semibold text-blue-800">Blood Pressure</h5>
                              <p className="text-xl font-bold text-blue-600">
                                {selectedLabTest.results.vitalSigns.bloodPressure.systolic}/{selectedLabTest.results.vitalSigns.bloodPressure.diastolic}
                              </p>
                              <p className="text-xs text-blue-600">mmHg</p>
                            </div>
                            <div className="bg-blue-200 p-2 rounded-full">
                              <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {(selectedLabTest.results.vitalSigns.heartRate?.beatsPerMinute || selectedLabTest.results.vitalSigns.heartRate?.level) && (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="text-sm font-semibold text-green-800">Heart Rate</h5>
                              <p className="text-xl font-bold text-green-600">
                                {selectedLabTest.results.vitalSigns.heartRate.beatsPerMinute} BPM
                              </p>
                              {selectedLabTest.results.vitalSigns.heartRate.level && (
                                <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium mt-1 ${
                                  selectedLabTest.results.vitalSigns.heartRate.level === 'Normal' ? 'bg-green-100 text-green-800' :
                                  selectedLabTest.results.vitalSigns.heartRate.level === 'High' ? 'bg-red-100 text-red-800' :
                                  'bg-yellow-100 text-yellow-800'
                                }`}>
                                  {selectedLabTest.results.vitalSigns.heartRate.level}
                                </span>
                              )}
                            </div>
                            <div className="bg-green-200 p-2 rounded-full">
                              <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Interpretation */}
                {selectedLabTest.results.interpretation && (
                  <div className="mb-6">
                    <h4 className="text-md font-semibold text-gray-900 mb-2">Clinical Interpretation</h4>
                    <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <p className="text-sm text-gray-800">{selectedLabTest.results.interpretation}</p>
                    </div>
                  </div>
                )}

                {/* Recommendations */}
                {selectedLabTest.results.recommendations && (
                  <div className="mb-6">
                    <h4 className="text-md font-semibold text-gray-900 mb-2">Recommendations</h4>
                    <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                      <p className="text-sm text-gray-800">{selectedLabTest.results.recommendations}</p>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex justify-center space-x-4 mt-6">
                  <button
                    onClick={() => generateLabResultPDF(selectedLabTest)}
                    className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Download PDF
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    Print Results
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </>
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
        {/* Enhanced Tabs Navigation */}
        <div className="mb-8 px-4 sm:px-0">
          <div className="bg-white rounded-xl shadow-lg overflow-hidden">
            <nav className="flex space-x-0 overflow-x-auto">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-3 px-6 py-4 text-sm font-semibold whitespace-nowrap transition-all duration-300 ${
                  activeTab === 'dashboard'
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5v4M16 5v4" />
                </svg>
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('appointments')}
                className={`flex items-center gap-3 px-6 py-4 text-sm font-semibold whitespace-nowrap transition-all duration-300 ${
                  activeTab === 'appointments'
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                My Appointments
              </button>
              <button
                onClick={() => setActiveTab('book')}
                className={`flex items-center gap-3 px-6 py-4 text-sm font-semibold whitespace-nowrap transition-all duration-300 ${
                  activeTab === 'book'
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Book Appointment
              </button>
              <button
                onClick={() => setActiveTab('lab-tests')}
                className={`flex items-center gap-3 px-6 py-4 text-sm font-semibold whitespace-nowrap transition-all duration-300 ${
                  activeTab === 'lab-tests'
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50'
                }`}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                Lab Tests
              </button>
            </nav>
          </div>
        </div>
        
        <div className="px-4 py-6 sm:px-0">
          <div className="min-h-screen">
            <div className="animate-fade-in">
              {activeTab === 'dashboard' && renderDashboardContent()}
              {activeTab === 'appointments' && renderAppointmentsContent()}
              {activeTab === 'book' && renderBookAppointmentContent()}
              {activeTab === 'lab-tests' && renderLabTestsContent()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDashboard;
