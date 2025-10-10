import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../common/Navbar';
import { medicationAPI, prescriptionAPI } from '../../utils/api';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const PharmacistDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Medications state
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [showMedicationModal, setShowMedicationModal] = useState(false);
  const [editingMedication, setEditingMedication] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Prescriptions state
  const [prescriptions, setPrescriptions] = useState([]);
  const [loadingPrescriptions, setLoadingPrescriptions] = useState(false);
  const [prescriptionSearchTerm, setPrescriptionSearchTerm] = useState('');
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [prescriptionFilter, setPrescriptionFilter] = useState('all'); // all, pending, processed
  
  // Rejection modal state
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [prescriptionToReject, setPrescriptionToReject] = useState(null);
  
  // Medication form data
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
  
  // Dashboard stats
  const [dashboardStats, setDashboardStats] = useState({
    totalMedications: 0,
    lowStockItems: 0,
    expiringSoon: 0,
    totalValue: 0,
    pendingPrescriptions: 0,
    processedToday: 0
  });
  
  // Fetch data when component mounts and when tabs change
  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchDashboardData();
    } else if (activeTab === 'inventory') {
      fetchMedications();
    } else if (activeTab === 'prescriptions') {
      fetchPrescriptions();
    }
  }, [activeTab]);
  
  // Fetch dashboard data
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [medicationsRes, prescriptionsRes] = await Promise.all([
        medicationAPI.getMedications(),
        prescriptionAPI.getPrescriptions()
      ]);
      
      const meds = medicationsRes.data;
      const presc = prescriptionsRes.data.prescriptions || prescriptionsRes.data;
      
      const stats = {
        totalMedications: meds.length,
        lowStockItems: meds.filter(med => med.quantity <= med.reorderLevel).length,
        expiringSoon: meds.filter(med => {
          const expiryDate = new Date(med.expiryDate);
          const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          return expiryDate < thirtyDaysFromNow && expiryDate > new Date();
        }).length,
        totalValue: meds.reduce((sum, med) => sum + (med.price * med.quantity), 0),
        pendingPrescriptions: presc.filter(p => p.status === 'pending').length,
        acceptedPrescriptions: presc.filter(p => p.status === 'accepted').length,
        processedToday: presc.filter(p => {
          const today = new Date();
          const prescDate = new Date(p.updatedAt);
          return prescDate.toDateString() === today.toDateString() && p.status === 'processed';
        }).length
      };
      
      setDashboardStats(stats);
      setMedications(meds);
      setPrescriptions(presc);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch dashboard data');
    } finally {
      setLoading(false);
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

  // Function to fetch prescriptions
  const fetchPrescriptions = async () => {
    try {
      setLoadingPrescriptions(true);
      const response = await prescriptionAPI.getPrescriptions();
      setPrescriptions(response.data.prescriptions || response.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch prescriptions');
    } finally {
      setLoadingPrescriptions(false);
    }
  };

  // Function to accept prescription
  const acceptPrescription = async (prescriptionId) => {
    try {
      setLoading(true);
      await prescriptionAPI.acceptPrescription(prescriptionId);
      
      // Update the local state
      const updatedPrescriptions = prescriptions.map(p => 
        p._id === prescriptionId 
          ? { ...p, status: 'accepted', reviewedAt: new Date(), reviewedBy: user._id }
          : p
      );
      setPrescriptions(updatedPrescriptions);
      setSuccess('Prescription accepted successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept prescription');
    } finally {
      setLoading(false);
    }
  };

  // Function to handle rejection confirmation
  const handleRejectClick = (prescription) => {
    setPrescriptionToReject(prescription);
    setRejectionReason('');
    setShowRejectionModal(true);
  };

  // Function to reject prescription
  const rejectPrescription = async () => {
    if (!rejectionReason.trim()) {
      setError('Please provide a reason for rejection');
      return;
    }

    try {
      setLoading(true);
      await prescriptionAPI.rejectPrescription(prescriptionToReject._id, rejectionReason);
      
      // Update the local state
      const updatedPrescriptions = prescriptions.map(p => 
        p._id === prescriptionToReject._id 
          ? { ...p, status: 'rejected', rejectionReason, reviewedAt: new Date(), reviewedBy: user._id }
          : p
      );
      setPrescriptions(updatedPrescriptions);
      setSuccess('Prescription rejected successfully');
      setShowRejectionModal(false);
      setPrescriptionToReject(null);
      setRejectionReason('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reject prescription');
    } finally {
      setLoading(false);
    }
  };

  // Function to process prescription (mark as processed)
  const processPrescription = async (prescriptionId) => {
    try {
      setLoading(true);
      await prescriptionAPI.processPrescription(prescriptionId);
      
      // Update the local state
      const updatedPrescriptions = prescriptions.map(p => 
        p._id === prescriptionId 
          ? { ...p, status: 'processed', processedAt: new Date(), processedBy: user._id }
          : p
      );
      setPrescriptions(updatedPrescriptions);
      setSuccess('Prescription processed successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to process prescription');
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
      
      // Clear the success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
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
      
      // Clear the success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete medication');
    } finally {
      setLoading(false);
    }
  };

  // Enhanced PDF generation with analytics
  const generateInventoryPDF = () => {
    const doc = new jsPDF();
    const currentDate = new Date().toLocaleDateString();
    
    // Header
    doc.setFontSize(20);
    doc.setTextColor(40);
    doc.text('Pharmacy Inventory Report', 105, 20, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Generated on: ${currentDate}`, 105, 30, { align: 'center' });
    doc.text(`Pharmacist: ${user?.firstName} ${user?.lastName}`, 105, 38, { align: 'center' });
    
    // Summary Statistics
    doc.setFontSize(16);
    doc.setTextColor(40);
    doc.text('Inventory Summary', 20, 55);
    
    const summaryData = [
      ['Total Medications', medications.length.toString()],
      ['Low Stock Items', medications.filter(med => med.quantity <= med.reorderLevel).length.toString()],
      ['Expiring Soon (30 days)', medications.filter(med => {
        const expiryDate = new Date(med.expiryDate);
        const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        return expiryDate < thirtyDaysFromNow && expiryDate > new Date();
      }).length.toString()],
      ['Total Stock Value', `$${medications.reduce((sum, med) => sum + (med.price * med.quantity), 0).toFixed(2)}`],
      ['Average Price per Item', `$${(medications.reduce((sum, med) => sum + med.price, 0) / medications.length || 0).toFixed(2)}`]
    ];
    
    autoTable(doc, {
      startY: 65,
      head: [['Metric', 'Value']],
      body: summaryData,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185] },
      alternateRowStyles: { fillColor: [245, 245, 245] }
    });
    
    // Category breakdown
    const categoryBreakdown = medications.reduce((acc, med) => {
      acc[med.category] = (acc[med.category] || 0) + 1;
      return acc;
    }, {});
    
    const categoryData = Object.entries(categoryBreakdown).map(([category, count]) => [
      category, 
      count.toString(),
      `${((count / medications.length) * 100).toFixed(1)}%`
    ]);
    
    let currentY = doc.lastAutoTable.finalY + 20;
    doc.setFontSize(16);
    doc.text('Category Breakdown', 20, currentY);
    
    autoTable(doc, {
      startY: currentY + 10,
      head: [['Category', 'Count', 'Percentage']],
      body: categoryData,
      theme: 'grid',
      headStyles: { fillColor: [52, 152, 219] }
    });
    
    // Critical Items (Low Stock + Expiring)
    const criticalItems = medications.filter(med => 
      med.quantity <= med.reorderLevel || 
      (new Date(med.expiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) && 
       new Date(med.expiryDate) > new Date())
    );
    
    if (criticalItems.length > 0) {
      currentY = doc.lastAutoTable.finalY + 20;
      doc.setFontSize(16);
      doc.setTextColor(220, 53, 69);
      doc.text('Critical Items Alert', 20, currentY);
      
      const criticalData = criticalItems.map(med => [
        med.name,
        med.quantity.toString(),
        med.reorderLevel.toString(),
        new Date(med.expiryDate).toLocaleDateString(),
        med.quantity <= med.reorderLevel ? 'Low Stock' : 'Expiring Soon'
      ]);
      
      autoTable(doc, {
        startY: currentY + 10,
        head: [['Medication', 'Current Stock', 'Reorder Level', 'Expiry Date', 'Alert Type']],
        body: criticalData,
        theme: 'grid',
        headStyles: { fillColor: [220, 53, 69] }
      });
    }
    
    // Add new page for detailed inventory
    doc.addPage();
    doc.setFontSize(16);
    doc.setTextColor(40);
    doc.text('Detailed Inventory', 20, 20);
    
    const inventoryData = medications.map(med => [
      med.name,
      med.genericName || '-',
      med.category,
      med.form,
      med.quantity.toString(),
      `$${med.price.toFixed(2)}`,
      new Date(med.expiryDate).toLocaleDateString(),
      med.manufacturer || '-'
    ]);
    
    autoTable(doc, {
      startY: 30,
      head: [['Name', 'Generic Name', 'Category', 'Form', 'Stock', 'Price', 'Expiry', 'Manufacturer']],
      body: inventoryData,
      theme: 'striped',
      headStyles: { fillColor: [41, 128, 185] },
      styles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 25 },
        2: { cellWidth: 20 },
        3: { cellWidth: 15 },
        4: { cellWidth: 15 },
        5: { cellWidth: 15 },
        6: { cellWidth: 20 },
        7: { cellWidth: 25 }
      }
    });
    
    // Footer
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Page ${i} of ${pageCount}`, 105, 285, { align: 'center' });
      doc.text('Hosmitel Pharmacy Management System', 105, 295, { align: 'center' });
    }
    
    // Save the PDF
    doc.save(`Pharmacy_Inventory_Report_${currentDate.replace(/\//g, '-')}.pdf`);
    setSuccess('Inventory report generated successfully!');
    setTimeout(() => setSuccess(''), 3000);
  };

  // Function to render dashboard overview content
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
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                </div>
                <div className="ml-4">
                  <h2 className="text-xl font-semibold text-gray-900">
                    Welcome back, {user?.firstName} {user?.lastName}
                  </h2>
                  <p className="text-sm text-gray-600">
                    Employee ID: {user?.employeeId} • Department: {user?.department || 'Pharmacy'}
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
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Total Medications</p>
                <p className="text-2xl font-bold text-gray-900">{dashboardStats.totalMedications}</p>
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
                <p className="text-sm font-medium text-gray-500">Low Stock</p>
                <p className="text-2xl font-bold text-red-600">{dashboardStats.lowStockItems}</p>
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
                <p className="text-sm font-medium text-gray-500">Expiring Soon</p>
                <p className="text-2xl font-bold text-yellow-600">{dashboardStats.expiringSoon}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-md p-2">
                <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Stock Value</p>
                <p className="text-2xl font-bold text-green-600">${dashboardStats.totalValue.toFixed(0)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-purple-100 rounded-md p-2">
                <svg className="h-5 w-5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Pending Rx</p>
                <p className="text-2xl font-bold text-purple-600">{dashboardStats.pendingPrescriptions}</p>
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
                <p className="text-sm font-medium text-gray-500">Processed Today</p>
                <p className="text-2xl font-bold text-indigo-600">{dashboardStats.processedToday}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Prescription Management */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-green-300 transition-all transform hover:-translate-y-1"
            onClick={() => setActiveTab('prescriptions')}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
                <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Prescriptions</h3>
              <p className="text-sm text-gray-600 mb-4">Process and manage prescriptions</p>
              <span className="inline-flex items-center text-green-600 font-medium text-sm">
                View Prescriptions
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </div>

          {/* Inventory Management */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-blue-300 transition-all transform hover:-translate-y-1"
            onClick={() => setActiveTab('inventory')}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 mb-4">
                <svg className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Inventory</h3>
              <p className="text-sm text-gray-600 mb-4">Manage drug inventory and stock</p>
              <span className="inline-flex items-center text-blue-600 font-medium text-sm">
                Manage Inventory
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </div>

          {/* Drug Information */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-purple-300 transition-all transform hover:-translate-y-1"
            onClick={() => setActiveTab('drug-info')}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-purple-100 mb-4">
                <svg className="h-8 w-8 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Drug Information</h3>
              <p className="text-sm text-gray-600 mb-4">Access comprehensive drug database</p>
              <span className="inline-flex items-center text-purple-600 font-medium text-sm">
                View Database
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </div>

          {/* Reports */}
          <div 
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm cursor-pointer hover:shadow-lg hover:border-orange-300 transition-all transform hover:-translate-y-1"
            onClick={generateInventoryPDF}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-orange-100 mb-4">
                <svg className="h-8 w-8 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Generate Report</h3>
              <p className="text-sm text-gray-600 mb-4">Download inventory analytics PDF</p>
              <span className="inline-flex items-center text-orange-600 font-medium text-sm">
                Download Report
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

  // Function to render medication inventory content
  const renderInventoryContent = () => {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h2 className="text-xl font-bold text-gray-900">Medication Stock Management</h2>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <button
              onClick={generateInventoryPDF}
              className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <svg className="-ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download Report
            </button>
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
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <svg className="-ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Add Medication
            </button>
          </div>
        </div>
        
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-4 py-5 border-b border-gray-200 sm:px-6">
            <div className="flex justify-between items-center flex-col sm:flex-row space-y-3 sm:space-y-0">
              <h3 className="text-base font-medium text-gray-900">Medication Inventory</h3>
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
                      med.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      med.genericName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      med.category?.toLowerCase().includes(searchTerm.toLowerCase())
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
      </div>
    );
  };
  
  // Function to render prescriptions content
  const renderPrescriptionsContent = () => {
    const filteredPrescriptions = prescriptions.filter(p => {
      const matchesSearch = p.patient?.firstName?.toLowerCase().includes(prescriptionSearchTerm.toLowerCase()) ||
                           p.patient?.lastName?.toLowerCase().includes(prescriptionSearchTerm.toLowerCase()) ||
                           p.doctor?.firstName?.toLowerCase().includes(prescriptionSearchTerm.toLowerCase()) ||
                           p.doctor?.lastName?.toLowerCase().includes(prescriptionSearchTerm.toLowerCase()) ||
                           p.diagnosis?.toLowerCase().includes(prescriptionSearchTerm.toLowerCase());
      
      if (prescriptionFilter === 'all') return matchesSearch;
      if (prescriptionFilter === 'pending') return matchesSearch && p.status === 'pending';
      if (prescriptionFilter === 'accepted') return matchesSearch && p.status === 'accepted';
      if (prescriptionFilter === 'rejected') return matchesSearch && p.status === 'rejected';
      if (prescriptionFilter === 'processed') return matchesSearch && p.status === 'processed';
      return matchesSearch;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h2 className="text-xl font-bold text-gray-900">Prescription Management</h2>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <div className="relative">
              <input
                type="text"
                placeholder="Search prescriptions..."
                className="w-full sm:w-64 pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={prescriptionSearchTerm}
                onChange={(e) => setPrescriptionSearchTerm(e.target.value)}
              />
              <div className="absolute left-3 top-2.5 text-gray-400">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>
            <select
              value={prescriptionFilter}
              onChange={(e) => setPrescriptionFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Prescriptions</option>
              <option value="pending">Pending Review</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
              <option value="processed">Processed</option>
            </select>
          </div>
        </div>

        {/* Prescription Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-md p-2">
                <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Total Prescriptions</p>
                <p className="text-xl font-bold text-gray-900">{prescriptions.length}</p>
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
                <p className="text-sm font-medium text-gray-500">Pending Review</p>
                <p className="text-xl font-bold text-yellow-600">
                  {prescriptions.filter(p => p.status === 'pending').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-md p-2">
                <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Accepted</p>
                <p className="text-xl font-bold text-blue-600">
                  {prescriptions.filter(p => p.status === 'accepted').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-md p-2">
                <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Processed Today</p>
                <p className="text-xl font-bold text-green-600">{dashboardStats.processedToday}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Prescriptions Table */}
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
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
                    Diagnosis
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Medications
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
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
                {loadingPrescriptions ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-sm text-gray-500">
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                        <span className="ml-2">Loading prescriptions...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredPrescriptions.length > 0 ? (
                  filteredPrescriptions.map((prescription) => (
                    <tr key={prescription._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <span className="text-sm font-medium text-blue-700">
                              {prescription.patient?.firstName?.charAt(0)}{prescription.patient?.lastName?.charAt(0)}
                            </span>
                          </div>
                          <div className="ml-3">
                            <div className="text-sm font-medium text-gray-900">
                              {prescription.patient?.firstName} {prescription.patient?.lastName}
                            </div>
                            <div className="text-sm text-gray-500">{prescription.patient?.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          Dr. {prescription.doctor?.firstName} {prescription.doctor?.lastName}
                        </div>
                        <div className="text-sm text-gray-500">{prescription.doctor?.specialization}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900 max-w-xs truncate" title={prescription.diagnosis}>
                          {prescription.diagnosis}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">
                          {prescription.medications?.length || 0} medication(s)
                        </div>
                        <div className="text-xs text-gray-500">
                          {prescription.medications?.slice(0, 2).map(med => med.name).join(', ')}
                          {prescription.medications?.length > 2 && '...'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {new Date(prescription.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          prescription.status === 'processed' 
                            ? 'bg-green-100 text-green-800'
                            : prescription.status === 'accepted'
                            ? 'bg-blue-100 text-blue-800'
                            : prescription.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {prescription.status === 'processed' ? 'Processed' 
                           : prescription.status === 'accepted' ? 'Accepted'
                           : prescription.status === 'rejected' ? 'Rejected'
                           : 'Pending Review'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                        <button
                          onClick={() => {
                            setSelectedPrescription(prescription);
                            setShowPrescriptionModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          View
                        </button>
                        {prescription.status === 'pending' && (
                          <>
                            <button
                              onClick={() => acceptPrescription(prescription._id)}
                              className="text-green-600 hover:text-green-900"
                              disabled={loading}
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => handleRejectClick(prescription)}
                              className="text-red-600 hover:text-red-900"
                              disabled={loading}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {prescription.status === 'accepted' && (
                          <button
                            onClick={() => processPrescription(prescription._id)}
                            className="text-purple-600 hover:text-purple-900"
                            disabled={loading}
                          >
                            Process
                          </button>
                        )}
                        {prescription.status === 'rejected' && (
                          <span className="text-gray-500 text-sm">Rejected</span>
                        )}
                        {prescription.status === 'processed' && (
                          <span className="text-gray-500 text-sm">Completed</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-sm text-gray-500">
                      <div className="flex flex-col items-center">
                        <svg className="h-12 w-12 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <p>No prescriptions found</p>
                        <p className="text-xs text-gray-400 mt-1">Try adjusting your search or filter criteria</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };
  
  // Function to render drug information content
  const renderDrugInfoContent = () => {
    const categorizedMedications = medications.reduce((acc, med) => {
      if (!acc[med.category]) {
        acc[med.category] = [];
      }
      acc[med.category].push(med);
      return acc;
    }, {});

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h2 className="text-xl font-bold text-gray-900">Drug Information Database</h2>
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Search drugs..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <div className="absolute left-3 top-2.5 text-gray-400">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Drug Categories */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(categorizedMedications).map(([category, meds]) => (
            <div key={category} className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <div className="p-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">{category}</h3>
                <p className="text-sm text-gray-500">{meds.length} medication(s)</p>
              </div>
              <div className="p-4 space-y-3 max-h-64 overflow-y-auto">
                {meds
                  .filter(med => 
                    med.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    med.genericName?.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((med) => (
                    <div key={med._id} className="flex items-start justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 text-sm">{med.name}</h4>
                        {med.genericName && (
                          <p className="text-xs text-gray-500 mt-1">Generic: {med.genericName}</p>
                        )}
                        <div className="flex items-center mt-2 space-x-4 text-xs text-gray-600">
                          <span className="flex items-center">
                            <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                            </svg>
                            {med.form}
                          </span>
                          {med.dosage && (
                            <span className="flex items-center">
                              <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                              {med.dosage}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            med.quantity > med.reorderLevel 
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            Stock: {med.quantity}
                          </span>
                          <span className="text-xs font-medium text-gray-900">
                            ${med.price.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>

        {/* Drug Interaction Warnings */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">
                Drug Interaction Alert
              </h3>
              <div className="mt-2 text-sm text-yellow-700">
                <p>
                  Always check for potential drug interactions when processing prescriptions. 
                  Consult with the prescribing physician if you identify any concerning interactions.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Drug Facts */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <h4 className="text-lg font-semibold text-blue-600">{Object.keys(categorizedMedications).length}</h4>
            <p className="text-sm text-gray-600">Drug Categories</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <h4 className="text-lg font-semibold text-green-600">{medications.length}</h4>
            <p className="text-sm text-gray-600">Total Medications</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <h4 className="text-lg font-semibold text-yellow-600">
              {medications.filter(med => med.form === 'Tablet').length}
            </h4>
            <p className="text-sm text-gray-600">Tablets</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <h4 className="text-lg font-semibold text-purple-600">
              {medications.filter(med => med.form === 'Injection').length}
            </h4>
            <p className="text-sm text-gray-600">Injections</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Dashboard Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-4 md:mb-0">
              Pharmacist Dashboard
            </h1>
            
            {/* Tabs */}
            <div className="flex flex-wrap space-x-1 md:space-x-4">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'dashboard'
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('prescriptions')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'prescriptions'
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Prescriptions
              </button>
              <button
                onClick={() => {
                  setActiveTab('inventory');
                  fetchMedications();
                }}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'inventory'
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Inventory
              </button>
              <button
                onClick={() => setActiveTab('drug-info')}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === 'drug-info'
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                Drug Info
              </button>
            </div>
          </div>
          
          {/* Alert Messages */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-md flex justify-between">
              <span>{error}</span>
              <button onClick={() => setError(null)} className="font-bold">×</button>
            </div>
          )}
          
          {success && (
            <div className="mb-4 bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-md flex justify-between">
              <span>{success}</span>
              <button onClick={() => setSuccess('')} className="font-bold">×</button>
            </div>
          )}

          {/* Main Content Area */}
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              {activeTab === 'dashboard' && renderDashboardContent()}
              {activeTab === 'inventory' && renderInventoryContent()}
              {activeTab === 'prescriptions' && renderPrescriptionsContent()}
              {activeTab === 'drug-info' && renderDrugInfoContent()}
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
      
      {/* Prescription Details Modal */}
      {showPrescriptionModal && selectedPrescription && (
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
                    Prescription Details
                  </h3>
                  <button
                    onClick={() => setShowPrescriptionModal(false)}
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
                        <p className="font-medium">{selectedPrescription.patient?.firstName} {selectedPrescription.patient?.lastName}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Email:</span>
                        <p className="font-medium">{selectedPrescription.patient?.email}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Phone:</span>
                        <p className="font-medium">{selectedPrescription.patient?.phone || 'N/A'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Date of Birth:</span>
                        <p className="font-medium">
                          {selectedPrescription.patient?.dateOfBirth 
                            ? new Date(selectedPrescription.patient.dateOfBirth).toLocaleDateString()
                            : 'N/A'
                          }
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Doctor Information */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-2">Prescribing Doctor</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Name:</span>
                        <p className="font-medium">Dr. {selectedPrescription.doctor?.firstName} {selectedPrescription.doctor?.lastName}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Specialization:</span>
                        <p className="font-medium">{selectedPrescription.doctor?.specialization || 'N/A'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Diagnosis & Symptoms */}
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Diagnosis & Symptoms</h4>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="text-gray-500">Diagnosis:</span>
                        <p className="mt-1">{selectedPrescription.diagnosis}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Symptoms:</span>
                        <p className="mt-1">{selectedPrescription.symptoms}</p>
                      </div>
                    </div>
                  </div>

                  {/* Medications */}
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Prescribed Medications</h4>
                    <div className="space-y-3">
                      {selectedPrescription.medications?.map((medication, index) => (
                        <div key={index} className="border border-gray-200 rounded-lg p-3">
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-gray-500">Medication:</span>
                              <p className="font-medium">{medication.name}</p>
                            </div>
                            <div>
                              <span className="text-gray-500">Dosage:</span>
                              <p className="font-medium">{medication.dosage}</p>
                            </div>
                            <div>
                              <span className="text-gray-500">Frequency:</span>
                              <p className="font-medium">{medication.frequency}</p>
                            </div>
                            <div>
                              <span className="text-gray-500">Duration:</span>
                              <p className="font-medium">{medication.duration}</p>
                            </div>
                          </div>
                          {medication.instructions && (
                            <div className="mt-2">
                              <span className="text-gray-500 text-sm">Instructions:</span>
                              <p className="text-sm mt-1">{medication.instructions}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Additional Information */}
                  {(selectedPrescription.instructions || selectedPrescription.notes) && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Additional Information</h4>
                      <div className="space-y-2 text-sm">
                        {selectedPrescription.instructions && (
                          <div>
                            <span className="text-gray-500">Instructions:</span>
                            <p className="mt-1">{selectedPrescription.instructions}</p>
                          </div>
                        )}
                        {selectedPrescription.notes && (
                          <div>
                            <span className="text-gray-500">Notes:</span>
                            <p className="mt-1">{selectedPrescription.notes}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="bg-gray-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                {selectedPrescription.status !== 'processed' && (
                  <button
                    type="button"
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                    onClick={() => {
                      processPrescription(selectedPrescription._id);
                      setShowPrescriptionModal(false);
                    }}
                  >
                    Process Prescription
                  </button>
                )}
                <button
                  type="button"
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  onClick={() => setShowPrescriptionModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Rejection Modal */}
      {showRejectionModal && prescriptionToReject && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>
            
            <span className="hidden sm:inline-block sm:h-screen sm:align-middle" aria-hidden="true">&#8203;</span>
            
            <div className="inline-block transform overflow-hidden rounded-lg bg-white text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:align-middle">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-red-100 sm:mx-0 sm:h-10 sm:w-10">
                    <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                    <h3 className="text-lg font-medium leading-6 text-gray-900">
                      Reject Prescription
                    </h3>
                    <div className="mt-4">
                      <p className="text-sm text-gray-500 mb-4">
                        You are about to reject the prescription for{' '}
                        <span className="font-medium">
                          {prescriptionToReject.patient?.firstName} {prescriptionToReject.patient?.lastName}
                        </span>.
                        Please provide a reason for rejection.
                      </p>
                      <div>
                        <label htmlFor="rejectionReason" className="block text-sm font-medium text-gray-700 mb-2">
                          Reason for Rejection *
                        </label>
                        <textarea
                          id="rejectionReason"
                          rows="4"
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                          placeholder="Please explain why this prescription is being rejected..."
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="button"
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  onClick={rejectPrescription}
                  disabled={loading || !rejectionReason.trim()}
                >
                  {loading ? 'Rejecting...' : 'Reject Prescription'}
                </button>
                <button
                  type="button"
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  onClick={() => {
                    setShowRejectionModal(false);
                    setPrescriptionToReject(null);
                    setRejectionReason('');
                  }}
                  disabled={loading}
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
};

export default PharmacistDashboard;
