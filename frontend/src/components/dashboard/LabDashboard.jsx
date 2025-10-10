import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../common/Navbar';
import { labAPI } from '../../utils/api';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const LabDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [labTests, setLabTests] = useState([]);
  const [filteredTests, setFilteredTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedUrgency, setSelectedUrgency] = useState('all');
  const [selectedTest, setSelectedTest] = useState(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [showTestDetails, setShowTestDetails] = useState(false);
  const [resultForm, setResultForm] = useState({
    summary: '',
    parameters: [{ name: '', value: '', unit: '', referenceRange: '', status: 'normal' }],
    vitalSigns: {
      bloodGroup: '',
      hemoglobinPercentage: '',
      hemoglobinLevel: '',
      sugarLevel: '',
      bloodPressure: { systolic: '', diastolic: '' },
      heartRate: { beatsPerMinute: '', level: '' }
    },
    interpretation: '',
    recommendations: ''
  });
  const [editMode, setEditMode] = useState(false);
  
  // Dashboard statistics
  const [dashboardStats, setDashboardStats] = useState({
    totalTests: 0,
    pendingTests: 0,
    completedToday: 0,
    urgentTests: 0,
    inProgressTests: 0,
    completedTests: 0
  });

  useEffect(() => {
    if (activeTab === 'dashboard' || activeTab === 'tests') {
      fetchLabTests();
    }
  }, [activeTab]);

  useEffect(() => {
    filterTests();
    calculateStats();
  }, [searchQuery, selectedStatus, selectedUrgency, labTests]);
  
  useEffect(() => {
    calculateStats();
  }, [labTests]);

  const fetchLabTests = async () => {
    try {
      setLoading(true);
      const response = await labAPI.getLabTests();
      setLabTests(response.data || []);
      setError('');
    } catch (err) {
      setError('Failed to fetch lab tests');
      console.error('Error fetching lab tests:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const stats = {
      totalTests: labTests.length,
      pendingTests: labTests.filter(test => 
        test.status === 'requested' || test.status === 'scheduled' || test.status === 'sample-collected'
      ).length,
      completedToday: labTests.filter(test => {
        const testDate = new Date(test.updatedAt || test.createdAt);
        testDate.setHours(0, 0, 0, 0);
        return test.status === 'completed' && testDate.getTime() === today.getTime();
      }).length,
      urgentTests: labTests.filter(test => test.urgency === 'urgent' || test.urgency === 'emergency').length,
      inProgressTests: labTests.filter(test => test.status === 'in-progress').length,
      completedTests: labTests.filter(test => test.status === 'completed').length
    };
    
    setDashboardStats(stats);
  };

  const filterTests = () => {
    let filtered = labTests;

    // Filter by status
    if (selectedStatus !== 'all') {
      filtered = filtered.filter(test => test.status === selectedStatus);
    }

    // Filter by urgency
    if (selectedUrgency !== 'all') {
      filtered = filtered.filter(test => test.urgency === selectedUrgency);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter(test => {
        const searchLower = searchQuery.toLowerCase();
        const testType = test.testType?.toLowerCase() || '';
        const patientName = test.patient 
          ? `${test.patient.firstName || ''} ${test.patient.lastName || ''}`.toLowerCase()
          : '';
        const patientEmail = test.patient?.email?.toLowerCase() || '';
        
        return testType.includes(searchLower) ||
               patientName.includes(searchLower) ||
               patientEmail.includes(searchLower);
      });
    }

    setFilteredTests(filtered);
  };

  const handleSubmitResults = async (testId) => {
    try {
      setLoading(true);
      
      if (editMode) {
        await labAPI.updateLabResults(testId, resultForm);
      } else {
        await labAPI.submitLabResults(testId, resultForm);
      }
      
      setShowResultModal(false);
      setSelectedTest(null);
      setResultForm({
        summary: '',
        parameters: [{ name: '', value: '', unit: '', referenceRange: '', status: 'normal' }],
        interpretation: '',
        recommendations: ''
      });
      setEditMode(false);
      
      fetchLabTests(); // Refresh the list
      setSuccess(editMode ? 'Results updated successfully!' : 'Results submitted successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to submit results');
      console.error('Error submitting results:', err);
    } finally {
      setLoading(false);
    }
  };

  // Generate Lab Report PDF
  const generateLabReportPDF = () => {
    const doc = new jsPDF();
    const currentDate = new Date().toLocaleDateString();
    
    // Header
    doc.setFontSize(20);
    doc.setTextColor(40);
    doc.text('Laboratory Management Report', 105, 20, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Generated on: ${currentDate}`, 105, 30, { align: 'center' });
    doc.text(`Lab Manager: ${user?.firstName} ${user?.lastName}`, 105, 38, { align: 'center' });
    
    // Summary Statistics
    doc.setFontSize(16);
    doc.setTextColor(40);
    doc.text('Laboratory Summary', 20, 55);
    
    const summaryData = [
      ['Total Tests', dashboardStats.totalTests.toString()],
      ['Pending Tests', dashboardStats.pendingTests.toString()],
      ['In Progress', dashboardStats.inProgressTests.toString()],
      ['Completed Tests', dashboardStats.completedTests.toString()],
      ['Completed Today', dashboardStats.completedToday.toString()],
      ['Urgent Tests', dashboardStats.urgentTests.toString()]
    ];
    
    autoTable(doc, {
      startY: 65,
      head: [['Metric', 'Count']],
      body: summaryData,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] },
      alternateRowStyles: { fillColor: [245, 245, 245] }
    });
    
    // Test Status Distribution
    const statusDistribution = labTests.reduce((acc, test) => {
      acc[test.status] = (acc[test.status] || 0) + 1;
      return acc;
    }, {});
    
    const statusData = Object.entries(statusDistribution).map(([status, count]) => [
      status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' '),
      count.toString(),
      `${((count / labTests.length) * 100).toFixed(1)}%`
    ]);
    
    let currentY = doc.lastAutoTable.finalY + 20;
    doc.setFontSize(16);
    doc.text('Test Status Distribution', 20, currentY);
    
    autoTable(doc, {
      startY: currentY + 10,
      head: [['Status', 'Count', 'Percentage']],
      body: statusData,
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] }
    });
    
    // Urgent Tests
    const urgentTests = labTests.filter(test => test.urgency === 'urgent' || test.urgency === 'emergency');
    
    if (urgentTests.length > 0) {
      currentY = doc.lastAutoTable.finalY + 20;
      doc.setFontSize(16);
      doc.setTextColor(220, 53, 69);
      doc.text('Urgent Tests Alert', 20, currentY);
      
      const urgentData = urgentTests.map(test => [
        test.patient ? `${test.patient.firstName || ''} ${test.patient.lastName || ''}` : 'Unknown Patient',
        test.testType || 'Unknown Test',
        test.urgency || 'Unknown',
        test.status || 'Unknown',
        new Date(test.requestDate).toLocaleDateString()
      ]);
      
      autoTable(doc, {
        startY: currentY + 10,
        head: [['Patient', 'Test Type', 'Urgency', 'Status', 'Request Date']],
        body: urgentData,
        theme: 'grid',
        headStyles: { fillColor: [220, 53, 69] }
      });
    }
    
    // Add new page for detailed test list
    doc.addPage();
    doc.setFontSize(16);
    doc.setTextColor(40);
    doc.text('Detailed Test List', 20, 20);
    
    const testData = labTests.slice(0, 50).map(test => [
      test.patient ? `${test.patient.firstName || ''} ${test.patient.lastName || ''}` : 'Unknown',
      test.testType || 'Unknown',
      test.status || 'Unknown',
      test.urgency || 'routine',
      new Date(test.requestDate).toLocaleDateString(),
      test.results ? 'Yes' : 'No'
    ]);
    
    autoTable(doc, {
      startY: 30,
      head: [['Patient', 'Test Type', 'Status', 'Urgency', 'Request Date', 'Results']],
      body: testData,
      theme: 'striped',
      headStyles: { fillColor: [37, 99, 235] },
      styles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 35 },
        2: { cellWidth: 25 },
        3: { cellWidth: 20 },
        4: { cellWidth: 25 },
        5: { cellWidth: 20 }
      }
    });
    
    // Footer
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Page ${i} of ${pageCount}`, 105, 285, { align: 'center' });
      doc.text('Hosmitel Laboratory Management System', 105, 295, { align: 'center' });
    }
    
    // Save the PDF
    doc.save(`Lab_Management_Report_${currentDate.replace(/\//g, '-')}.pdf`);
    setSuccess('Lab report generated successfully!');
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleDeleteResults = async (testId) => {
    if (window.confirm('Are you sure you want to delete these results?')) {
      try {
        await labAPI.deleteLabResults(testId);
        fetchLabTests();
        setSuccess('Results deleted successfully!');
        setTimeout(() => setSuccess(''), 3000);
      } catch (err) {
        setError('Failed to delete results');
        console.error('Error deleting results:', err);
      }
    }
  };

  // Render dashboard overview content
  const renderDashboardContent = () => {
    return (
      <>
        {/* Welcome Section */}
        <div className="mb-8">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                    </svg>
                  </div>
                </div>
                <div className="ml-4">
                  <h2 className="text-xl font-semibold text-gray-900">
                    Welcome back, {user?.firstName} {user?.lastName}
                  </h2>
                  <p className="text-sm text-gray-600">
                    Lab Manager • Department: Laboratory Services
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500">Today</p>
                <p className="text-lg font-semibold text-gray-900">{new Date().toLocaleDateString()}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-md p-2">
                <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h2m2 0h2a2 2 0 002-2V7a2 2 0 00-2-2h-2m-2 0V3a2 2 0 012-2h2a2 2 0 012 2v2M9 5a2 2 0 012 2v2M9 5a2 2 0 012 2v2m6 0a2 2 0 012 2v6a2 2 0 01-2 2h-6a2 2 0 01-2-2V9a2 2 0 012-2h6z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Total Tests</p>
                <p className="text-2xl font-bold text-gray-900">{dashboardStats.totalTests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-100 rounded-md p-2">
                <svg className="h-5 w-5 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Pending</p>
                <p className="text-2xl font-bold text-yellow-600">{dashboardStats.pendingTests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-orange-100 rounded-md p-2">
                <svg className="h-5 w-5 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">In Progress</p>
                <p className="text-2xl font-bold text-orange-600">{dashboardStats.inProgressTests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-md p-2">
                <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Completed</p>
                <p className="text-2xl font-bold text-green-600">{dashboardStats.completedTests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-100 rounded-md p-2">
                <svg className="h-5 w-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Urgent</p>
                <p className="text-2xl font-bold text-red-600">{dashboardStats.urgentTests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-indigo-100 rounded-md p-2">
                <svg className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h2m2 0h2m-6-4h6m-2-2V9a2 2 0 00-2-2H9a2 2 0 00-2 2v2z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Today</p>
                <p className="text-2xl font-bold text-indigo-600">{dashboardStats.completedToday}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Test Management */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-blue-300 transition-all transform hover:-translate-y-1"
            onClick={() => setActiveTab('tests')}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 mb-4">
                <svg className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Lab Tests</h3>
              <p className="text-sm text-gray-600 mb-4">Manage test requests and results</p>
              <span className="inline-flex items-center text-blue-600 font-medium text-sm">
                View Tests
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </div>

          {/* Analytics */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-green-300 transition-all transform hover:-translate-y-1"
            onClick={() => setActiveTab('analytics')}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
                <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Analytics</h3>
              <p className="text-sm text-gray-600 mb-4">View lab performance metrics</p>
              <span className="inline-flex items-center text-green-600 font-medium text-sm">
                View Analytics
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </div>

          {/* Quality Control */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-purple-300 transition-all transform hover:-translate-y-1"
            onClick={() => setActiveTab('quality')}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-purple-100 mb-4">
                <svg className="h-8 w-8 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Quality Control</h3>
              <p className="text-sm text-gray-600 mb-4">Ensure test accuracy and compliance</p>
              <span className="inline-flex items-center text-purple-600 font-medium text-sm">
                View QC
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </div>

          {/* Reports */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-orange-300 transition-all transform hover:-translate-y-1"
            onClick={generateLabReportPDF}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-orange-100 mb-4">
                <svg className="h-8 w-8 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Generate Report</h3>
              <p className="text-sm text-gray-600 mb-4">Download comprehensive lab report</p>
              <span className="inline-flex items-center text-orange-600 font-medium text-sm">
                Download PDF
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </>
    );
  };

  const openResultModal = (test, edit = false) => {
    setSelectedTest(test);
    setEditMode(edit);
    
    if (edit && test.results) {
      setResultForm({
        summary: test.results.summary || '',
        parameters: test.results.parameters || [{ name: '', value: '', unit: '', referenceRange: '', status: 'normal' }],
        vitalSigns: test.results.vitalSigns || {
          bloodGroup: '',
          hemoglobinPercentage: '',
          hemoglobinLevel: '',
          sugarLevel: '',
          bloodPressure: { systolic: '', diastolic: '' },
          heartRate: { beatsPerMinute: '', level: '' }
        },
        interpretation: test.results.interpretation || '',
        recommendations: test.results.recommendations || ''
      });
    } else {
      setResultForm({
        summary: '',
        parameters: [{ name: '', value: '', unit: '', referenceRange: '', status: 'normal' }],
        vitalSigns: {
          bloodGroup: '',
          hemoglobinPercentage: '',
          hemoglobinLevel: '',
          sugarLevel: '',
          bloodPressure: { systolic: '', diastolic: '' },
          heartRate: { beatsPerMinute: '', level: '' }
        },
        interpretation: '',
        recommendations: ''
      });
    }
    
    setShowResultModal(true);
  };

  const addParameter = () => {
    setResultForm(prev => ({
      ...prev,
      parameters: [...prev.parameters, { name: '', value: '', unit: '', referenceRange: '', status: 'normal' }]
    }));
  };

  const removeParameter = (index) => {
    if (resultForm.parameters.length > 1) {
      setResultForm(prev => ({
        ...prev,
        parameters: prev.parameters.filter((_, i) => i !== index)
      }));
    }
  };

  const updateParameter = (index, field, value) => {
    setResultForm(prev => ({
      ...prev,
      parameters: prev.parameters.map((param, i) => 
        i === index ? { ...param, [field]: value } : param
      )
    }));
  };

  const getStatusBadge = (status) => {
    const statusColors = {
      'requested': 'bg-yellow-100 text-yellow-800',
      'scheduled': 'bg-blue-100 text-blue-800',
      'sample-collected': 'bg-purple-100 text-purple-800',
      'in-progress': 'bg-orange-100 text-orange-800',
      'completed': 'bg-green-100 text-green-800',
      'cancelled': 'bg-red-100 text-red-800'
    };
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' ')}
      </span>
    );
  };

  const getUrgencyBadge = (urgency) => {
    const urgencyColors = {
      'routine': 'bg-gray-100 text-gray-800',
      'urgent': 'bg-orange-100 text-orange-800',
      'emergency': 'bg-red-100 text-red-800'
    };
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${urgencyColors[urgency] || 'bg-gray-100 text-gray-800'}`}>
        {urgency.charAt(0).toUpperCase() + urgency.slice(1)}
      </span>
    );
  };

  // Render tests management content
  const renderTestsContent = () => {
    return (
      <div className="space-y-6">
        {/* Search and Filters */}
        <div className="bg-white shadow-sm rounded-lg border border-gray-200">
          <div className="px-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Search Tests
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by test type, patient name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <div className="absolute left-3 top-2.5 text-gray-400">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Filter by Status
                </label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Statuses</option>
                  <option value="requested">Requested</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="sample-collected">Sample Collected</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Filter by Urgency
                </label>
                <select
                  value={selectedUrgency}
                  onChange={(e) => setSelectedUrgency(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Urgencies</option>
                  <option value="routine">Routine</option>
                  <option value="urgent">Urgent</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>
              
              <div className="flex items-end">
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedStatus('all');
                    setSelectedUrgency('all');
                  }}
                  className="w-full bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Test Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-md p-2">
                <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h2m2 0h2a2 2 0 002-2V7a2 2 0 00-2-2h-2m-2 0V3a2 2 0 012-2h2a2 2 0 012 2v2M9 5a2 2 0 012 2v2M9 5a2 2 0 012 2v2m6 0a2 2 0 012 2v6a2 2 0 01-2 2h-6a2 2 0 01-2-2V9a2 2 0 012-2h6z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Total Tests</p>
                <p className="text-xl font-bold text-gray-900">{filteredTests.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-100 rounded-md p-2">
                <svg className="h-5 w-5 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Pending Processing</p>
                <p className="text-xl font-bold text-yellow-600">
                  {filteredTests.filter(test => test.status !== 'completed' && test.status !== 'cancelled').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-100 rounded-md p-2">
                <svg className="h-5 w-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Urgent Tests</p>
                <p className="text-xl font-bold text-red-600">
                  {filteredTests.filter(test => test.urgency === 'urgent' || test.urgency === 'emergency').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-md p-2">
                <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Completed</p>
                <p className="text-xl font-bold text-green-600">
                  {filteredTests.filter(test => test.status === 'completed').length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Lab Tests Table */}
        <div className="bg-white shadow-sm rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">
                Lab Test Requests ({filteredTests.length})
              </h3>
              <button
                onClick={generateLabReportPDF}
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <svg className="-ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Download Report
              </button>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Patient
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Test Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Urgency
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Request Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-8 text-center text-sm text-gray-500">
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                        <span className="ml-2">Loading lab tests...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredTests.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-8 text-center text-sm text-gray-500">
                      <div className="flex flex-col items-center">
                        <svg className="h-12 w-12 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                        </svg>
                        <p>No lab tests found</p>
                        <p className="text-xs text-gray-400 mt-1">Try adjusting your search or filter criteria</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTests.map((test) => (
                    <tr key={test._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <span className="text-sm font-medium text-blue-700">
                              {test.patient ? 
                                `${(test.patient.firstName || '').charAt(0)}${(test.patient.lastName || '').charAt(0)}` 
                                : 'UK'
                              }
                            </span>
                          </div>
                          <div className="ml-3">
                            <div className="text-sm font-medium text-gray-900">
                              {test.patient ? 
                                `${test.patient.firstName || 'Unknown'} ${test.patient.lastName || 'Patient'}` 
                                : 'Unknown Patient'
                              }
                            </div>
                            <div className="text-sm text-gray-500">
                              {test.patient?.email || 'No email provided'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {test.testType || 'Unknown Test'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(test.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getUrgencyBadge(test.urgency)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(test.requestDate).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => {
                              setSelectedTest(test);
                              setShowTestDetails(true);
                            }}
                            className="text-blue-600 hover:text-blue-900"
                          >
                            View
                          </button>
                          {test.status !== 'completed' && test.status !== 'cancelled' && (
                            <button
                              onClick={() => openResultModal(test)}
                              className="text-green-600 hover:text-green-900"
                            >
                              Submit Results
                            </button>
                          )}
                          
                          {test.status === 'completed' && test.results && (
                            <>
                              <button
                                onClick={() => openResultModal(test, true)}
                                className="text-orange-600 hover:text-orange-900"
                              >
                                Edit Results
                              </button>
                              <button
                                onClick={() => handleDeleteResults(test._id)}
                                className="text-red-600 hover:text-red-900"
                              >
                                Delete
                              </button>
                            </>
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
      </div>
    );
  };

  if (loading && labTests.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Dashboard Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-4 md:mb-0">
              Laboratory Dashboard
            </h1>
            
            {/* Tabs */}
            <div className="flex flex-wrap space-x-1 md:space-x-4">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'dashboard'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('tests')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'tests'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Lab Tests
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'analytics'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Analytics
              </button>
              <button
                onClick={() => setActiveTab('quality')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'quality'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Quality Control
              </button>
            </div>
          </div>
          
          {/* Alert Messages */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-md flex justify-between">
              <span>{error}</span>
              <button onClick={() => setError('')} className="font-bold">×</button>
            </div>
          )}
          
          {success && (
            <div className="mb-4 bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-md flex justify-between">
              <span>{success}</span>
              <button onClick={() => setSuccess('')} className="font-bold">×</button>
            </div>
          )}

          {/* Main Content Area */}
          <div className="bg-white overflow-hidden shadow-sm rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              {activeTab === 'dashboard' && renderDashboardContent()}
              {activeTab === 'tests' && renderTestsContent()}
              {activeTab === 'analytics' && (
                <div className="text-center py-10">
                  <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <h3 className="mt-2 text-lg font-medium text-gray-900">Lab Analytics</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Advanced analytics and reporting features coming soon.
                  </p>
                </div>
              )}
              {activeTab === 'quality' && (
                <div className="text-center py-10">
                  <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <h3 className="mt-2 text-lg font-medium text-gray-900">Quality Control</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Quality control and compliance management features coming soon.
                  </p>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Test Details Modal */}
      {showTestDetails && selectedTest && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>
            
            <span className="hidden sm:inline-block sm:h-screen sm:align-middle" aria-hidden="true">&#8203;</span>
            
            <div className="inline-block transform overflow-hidden rounded-lg bg-white text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-2xl sm:align-middle">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex items-start justify-between mb-4">
                  <h3 className="text-lg font-medium leading-6 text-gray-900">
                    Test Details
                  </h3>
                  <button
                    onClick={() => setShowTestDetails(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                <div className="space-y-4">
                  {/* Patient Information */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-2">Patient Information</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Name:</span>
                        <p className="font-medium">
                          {selectedTest.patient ? 
                            `${selectedTest.patient.firstName || 'Unknown'} ${selectedTest.patient.lastName || 'Patient'}` 
                            : 'Unknown Patient'
                          }
                        </p>
                      </div>
                      <div>
                        <span className="text-gray-500">Email:</span>
                        <p className="font-medium">{selectedTest.patient?.email || 'No email provided'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Phone:</span>
                        <p className="font-medium">{selectedTest.patient?.phone || 'N/A'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Date of Birth:</span>
                        <p className="font-medium">
                          {selectedTest.patient?.dateOfBirth 
                            ? new Date(selectedTest.patient.dateOfBirth).toLocaleDateString()
                            : 'N/A'
                          }
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Test Information */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-2">Test Information</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Test Type:</span>
                        <p className="font-medium">{selectedTest.testType || 'Unknown Test'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Status:</span>
                        <div className="mt-1">{getStatusBadge(selectedTest.status)}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Urgency:</span>
                        <div className="mt-1">{getUrgencyBadge(selectedTest.urgency)}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Request Date:</span>
                        <p className="font-medium">{new Date(selectedTest.requestDate).toLocaleDateString()}</p>
                      </div>
                    </div>
                    {selectedTest.instructions && (
                      <div className="mt-3">
                        <span className="text-gray-500">Instructions:</span>
                        <p className="mt-1">{selectedTest.instructions}</p>
                      </div>
                    )}
                  </div>

                  {/* Results Section */}
                  {selectedTest.results && (
                    <div className="bg-green-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Test Results</h4>
                      <div className="space-y-3">
                        {selectedTest.results.summary && (
                          <div>
                            <span className="text-gray-500 text-sm">Summary:</span>
                            <p className="mt-1">{selectedTest.results.summary}</p>
                          </div>
                        )}
                        
                        {/* Vital Signs Display */}
                        {selectedTest.results.vitalSigns && (
                          <div>
                            <span className="text-gray-500 text-sm">Vital Signs & Medical Results:</span>
                            <div className="mt-2 grid grid-cols-2 gap-3">
                              {selectedTest.results.vitalSigns.bloodGroup && (
                                <div className="bg-white rounded p-2 text-sm">
                                  <span className="font-medium text-gray-700">Blood Group:</span>
                                  <span className="ml-2 text-red-600 font-medium">{selectedTest.results.vitalSigns.bloodGroup}</span>
                                </div>
                              )}
                              {selectedTest.results.vitalSigns.hemoglobinPercentage && (
                                <div className="bg-white rounded p-2 text-sm">
                                  <span className="font-medium text-gray-700">Hemoglobin:</span>
                                  <span className="ml-2">{selectedTest.results.vitalSigns.hemoglobinPercentage}%</span>
                                  {selectedTest.results.vitalSigns.hemoglobinLevel && (
                                    <span className={`ml-2 px-2 py-1 rounded text-xs ${
                                      selectedTest.results.vitalSigns.hemoglobinLevel === 'Normal' ? 'bg-green-100 text-green-800' :
                                      selectedTest.results.vitalSigns.hemoglobinLevel === 'High' ? 'bg-red-100 text-red-800' :
                                      'bg-yellow-100 text-yellow-800'
                                    }`}>
                                      {selectedTest.results.vitalSigns.hemoglobinLevel}
                                    </span>
                                  )}
                                </div>
                              )}
                              {selectedTest.results.vitalSigns.sugarLevel && (
                                <div className="bg-white rounded p-2 text-sm">
                                  <span className="font-medium text-gray-700">Sugar Level:</span>
                                  <span className="ml-2">{selectedTest.results.vitalSigns.sugarLevel} mg/dL</span>
                                </div>
                              )}
                              {(selectedTest.results.vitalSigns.bloodPressure?.systolic || selectedTest.results.vitalSigns.bloodPressure?.diastolic) && (
                                <div className="bg-white rounded p-2 text-sm">
                                  <span className="font-medium text-gray-700">Blood Pressure:</span>
                                  <span className="ml-2">
                                    {selectedTest.results.vitalSigns.bloodPressure.systolic}/{selectedTest.results.vitalSigns.bloodPressure.diastolic} mmHg
                                  </span>
                                </div>
                              )}
                              {selectedTest.results.vitalSigns.heartRate?.beatsPerMinute && (
                                <div className="bg-white rounded p-2 text-sm">
                                  <span className="font-medium text-gray-700">Heart Rate:</span>
                                  <span className="ml-2">{selectedTest.results.vitalSigns.heartRate.beatsPerMinute} BPM</span>
                                  {selectedTest.results.vitalSigns.heartRate.level && (
                                    <span className={`ml-2 px-2 py-1 rounded text-xs ${
                                      selectedTest.results.vitalSigns.heartRate.level === 'Normal' ? 'bg-green-100 text-green-800' :
                                      selectedTest.results.vitalSigns.heartRate.level === 'High' ? 'bg-red-100 text-red-800' :
                                      'bg-yellow-100 text-yellow-800'
                                    }`}>
                                      {selectedTest.results.vitalSigns.heartRate.level}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        
                        {selectedTest.results.parameters && selectedTest.results.parameters.length > 0 && (
                          <div>
                            <span className="text-gray-500 text-sm">Additional Parameters:</span>
                            <div className="mt-2 space-y-2">
                              {selectedTest.results.parameters.map((param, index) => (
                                <div key={index} className="bg-white rounded p-2 text-sm">
                                  <div className="flex justify-between items-center">
                                    <span className="font-medium">{param.name}</span>
                                    <span className={`px-2 py-1 rounded text-xs ${
                                      param.status === 'normal' ? 'bg-green-100 text-green-800' :
                                      param.status === 'abnormal' ? 'bg-yellow-100 text-yellow-800' :
                                      'bg-red-100 text-red-800'
                                    }`}>
                                      {param.status}
                                    </span>
                                  </div>
                                  <div className="text-gray-600">
                                    {param.value} {param.unit} (Ref: {param.referenceRange})
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {selectedTest.results.interpretation && (
                          <div>
                            <span className="text-gray-500 text-sm">Interpretation:</span>
                            <p className="mt-1">{selectedTest.results.interpretation}</p>
                          </div>
                        )}
                        
                        {selectedTest.results.recommendations && (
                          <div>
                            <span className="text-gray-500 text-sm">Recommendations:</span>
                            <p className="mt-1">{selectedTest.results.recommendations}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="bg-gray-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                {selectedTest.status !== 'completed' && selectedTest.status !== 'cancelled' && (
                  <button
                    type="button"
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-blue-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                    onClick={() => {
                      setShowTestDetails(false);
                      openResultModal(selectedTest);
                    }}
                  >
                    Submit Results
                  </button>
                )}
                <button
                  type="button"
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  onClick={() => setShowTestDetails(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Result Modal */}
      {showResultModal && selectedTest && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>
            
            <span className="hidden sm:inline-block sm:h-screen sm:align-middle" aria-hidden="true">&#8203;</span>
            
            <div className="inline-block transform overflow-hidden rounded-lg bg-white text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-4xl sm:align-middle">
              <form onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmitResults(selectedTest._id);
                }}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="flex items-start justify-between mb-6">
                    <h3 className="text-lg font-medium leading-6 text-gray-900">
                      {editMode ? 'Edit' : 'Submit'} Lab Results - {selectedTest.testType}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setShowResultModal(false);
                        setSelectedTest(null);
                        setEditMode(false);
                      }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  
                  {/* Patient Info Header */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0">
                        <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                          <span className="text-lg font-medium text-blue-700">
                            {selectedTest.patient ? 
                              `${(selectedTest.patient.firstName || '').charAt(0)}${(selectedTest.patient.lastName || '').charAt(0)}` 
                              : 'UK'
                            }
                          </span>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-lg font-medium text-gray-900">
                          {selectedTest.patient ? 
                            `${selectedTest.patient.firstName || 'Unknown'} ${selectedTest.patient.lastName || 'Patient'}` 
                            : 'Unknown Patient'
                          }
                        </h4>
                        <p className="text-sm text-gray-500">
                          {selectedTest.testType} • {new Date(selectedTest.requestDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-6">
                    {/* Basic Information */}
                    <div className="bg-gray-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-3">Basic Information</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Status
                          </label>
                          <select
                            value={resultForm.status}
                            onChange={(e) => setResultForm({...resultForm, status: e.target.value})}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                          >
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                            <option value="requires_repeat">Requires Repeat</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Completion Date
                          </label>
                          <input
                            type="datetime-local"
                            value={resultForm.completionDate}
                            onChange={(e) => setResultForm({...resultForm, completionDate: e.target.value})}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Results Summary */}
                    <div className="bg-blue-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-3">Results Summary</h4>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Summary *
                        </label>
                        <textarea
                          value={resultForm.summary}
                          onChange={(e) => setResultForm(prev => ({ ...prev, summary: e.target.value }))}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          rows={3}
                          required
                          placeholder="Brief summary of test results..."
                        />
                      </div>
                      
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Detailed Findings
                        </label>
                        <textarea
                          value={resultForm.details}
                          onChange={(e) => setResultForm(prev => ({ ...prev, details: e.target.value }))}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          rows={3}
                          placeholder="Detailed findings and observations..."
                        />
                      </div>
                    </div>

                    {/* Test Parameters */}
                    <div className="bg-green-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-3">Test Parameters</h4>
                      <div className="space-y-3">
                        {resultForm.parameters.map((param, index) => (
                          <div key={index} className="bg-white rounded p-3 border border-gray-200">
                            <div className="grid grid-cols-5 gap-2">
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">Parameter</label>
                                <input
                                  type="text"
                                  placeholder="Parameter name"
                                  value={param.name}
                                  onChange={(e) => updateParameter(index, 'name', e.target.value)}
                                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">Value</label>
                                <input
                                  type="text"
                                  placeholder="Value"
                                  value={param.value}
                                  onChange={(e) => updateParameter(index, 'value', e.target.value)}
                                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">Unit</label>
                                <input
                                  type="text"
                                  placeholder="Unit"
                                  value={param.unit}
                                  onChange={(e) => updateParameter(index, 'unit', e.target.value)}
                                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">Reference</label>
                                <input
                                  type="text"
                                  placeholder="Reference range"
                                  value={param.referenceRange}
                                  onChange={(e) => updateParameter(index, 'referenceRange', e.target.value)}
                                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                                />
                              </div>
                              <div className="flex flex-col">
                                <label className="block text-xs text-gray-500 mb-1">Status</label>
                                <div className="flex space-x-1">
                                  <select
                                    value={param.status}
                                    onChange={(e) => updateParameter(index, 'status', e.target.value)}
                                    className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm"
                                  >
                                    <option value="normal">Normal</option>
                                    <option value="abnormal">Abnormal</option>
                                    <option value="critical">Critical</option>
                                  </select>
                                  {resultForm.parameters.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeParameter(index)}
                                      className="px-2 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600"
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={addParameter}
                          className="w-full border-2 border-dashed border-gray-300 rounded-lg p-3 text-gray-600 hover:border-blue-400 hover:text-blue-600"
                        >
                          + Add Parameter
                        </button>
                      </div>
                    </div>

                    {/* Vital Signs */}
                    <div className="bg-red-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-3">Vital Signs & Medical Test Results</h4>
                      <div className="grid grid-cols-2 gap-4">
                        {/* Blood Group */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Blood Group
                          </label>
                          <select
                            value={resultForm.vitalSigns.bloodGroup}
                            onChange={(e) => setResultForm(prev => ({
                              ...prev,
                              vitalSigns: { ...prev.vitalSigns, bloodGroup: e.target.value }
                            }))}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Select Blood Group</option>
                            <option value="A+">A+</option>
                            <option value="A-">A-</option>
                            <option value="B+">B+</option>
                            <option value="B-">B-</option>
                            <option value="AB+">AB+</option>
                            <option value="AB-">AB-</option>
                            <option value="O+">O+</option>
                            <option value="O-">O-</option>
                          </select>
                        </div>

                        {/* Hemoglobin Percentage */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Hemoglobin Percentage (%)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            value={resultForm.vitalSigns.hemoglobinPercentage}
                            onChange={(e) => setResultForm(prev => ({
                              ...prev,
                              vitalSigns: { ...prev.vitalSigns, hemoglobinPercentage: e.target.value }
                            }))}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g., 12.5"
                          />
                        </div>

                        {/* Hemoglobin Level */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Hemoglobin Level
                          </label>
                          <select
                            value={resultForm.vitalSigns.hemoglobinLevel}
                            onChange={(e) => setResultForm(prev => ({
                              ...prev,
                              vitalSigns: { ...prev.vitalSigns, hemoglobinLevel: e.target.value }
                            }))}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Select Level</option>
                            <option value="High">High</option>
                            <option value="Normal">Normal</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>

                        {/* Sugar Level */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Sugar Level (mg/dL)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={resultForm.vitalSigns.sugarLevel}
                            onChange={(e) => setResultForm(prev => ({
                              ...prev,
                              vitalSigns: { ...prev.vitalSigns, sugarLevel: e.target.value }
                            }))}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g., 100"
                          />
                        </div>

                        {/* Blood Pressure */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Blood Pressure (mmHg)
                          </label>
                          <div className="flex space-x-2">
                            <input
                              type="number"
                              min="0"
                              value={resultForm.vitalSigns.bloodPressure.systolic}
                              onChange={(e) => setResultForm(prev => ({
                                ...prev,
                                vitalSigns: { 
                                  ...prev.vitalSigns, 
                                  bloodPressure: { ...prev.vitalSigns.bloodPressure, systolic: e.target.value }
                                }
                              }))}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Systolic"
                            />
                            <span className="text-gray-500 self-center">/</span>
                            <input
                              type="number"
                              min="0"
                              value={resultForm.vitalSigns.bloodPressure.diastolic}
                              onChange={(e) => setResultForm(prev => ({
                                ...prev,
                                vitalSigns: { 
                                  ...prev.vitalSigns, 
                                  bloodPressure: { ...prev.vitalSigns.bloodPressure, diastolic: e.target.value }
                                }
                              }))}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Diastolic"
                            />
                          </div>
                        </div>

                        {/* Heart Rate */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Heart Rate (BPM)
                          </label>
                          <div className="space-y-2">
                            <input
                              type="number"
                              min="0"
                              value={resultForm.vitalSigns.heartRate.beatsPerMinute}
                              onChange={(e) => setResultForm(prev => ({
                                ...prev,
                                vitalSigns: { 
                                  ...prev.vitalSigns, 
                                  heartRate: { ...prev.vitalSigns.heartRate, beatsPerMinute: e.target.value }
                                }
                              }))}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Beats per minute"
                            />
                            <select
                              value={resultForm.vitalSigns.heartRate.level}
                              onChange={(e) => setResultForm(prev => ({
                                ...prev,
                                vitalSigns: { 
                                  ...prev.vitalSigns, 
                                  heartRate: { ...prev.vitalSigns.heartRate, level: e.target.value }
                                }
                              }))}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="">Select Heart Rate Level</option>
                              <option value="High">High</option>
                              <option value="Normal">Normal</option>
                              <option value="Low">Low</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Clinical Assessment */}
                    <div className="bg-yellow-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-3">Clinical Assessment</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Interpretation
                          </label>
                          <textarea
                            value={resultForm.interpretation}
                            onChange={(e) => setResultForm(prev => ({ ...prev, interpretation: e.target.value }))}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            rows={3}
                            placeholder="Clinical interpretation..."
                          />
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Recommendations
                          </label>
                          <textarea
                            value={resultForm.recommendations}
                            onChange={(e) => setResultForm(prev => ({ ...prev, recommendations: e.target.value }))}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            rows={3}
                            placeholder="Clinical recommendations..."
                          />
                        </div>
                      </div>
                    </div>

                    {/* Lab Comments */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Lab Comments & Notes
                      </label>
                      <textarea
                        value={resultForm.labComments}
                        onChange={(e) => setResultForm(prev => ({ ...prev, labComments: e.target.value }))}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={2}
                        placeholder="Additional lab comments or technical notes..."
                      />
                    </div>
                  </div>
                </div>
                
                <div className="bg-gray-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                  <button
                    type="submit"
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-blue-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    {editMode ? 'Update Results' : 'Submit Results'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowResultModal(false);
                      setSelectedTest(null);
                      setEditMode(false);
                    }}
                    className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LabDashboard;
