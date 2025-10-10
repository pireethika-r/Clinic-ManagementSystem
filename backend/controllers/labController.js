const { validationResult } = require('express-validator');
const LabTest = require('../models/LabTest');

// @desc    Get all lab tests
// @route   GET /api/lab-tests
// @access  Private
const getAllLabTests = async (req, res) => {
  try {
    const { id, role } = req.user;
    
    let query = {};
    
    // Filter based on user role
    if (role === 'user') {
      // Regular users can only see their own lab tests
      query.patient = id;
    } else if (role === 'doctor') {
      // Doctors can see tests they ordered
      query.doctor = id;
    } else if (role === 'lab_manager') {
      // Lab managers can see all tests or those assigned to them
      if (req.query.assigned === 'true') {
        query.labManager = id;
      }
    } else if (role !== 'admin') {
      // Other roles shouldn't access lab tests
      return res.status(403).json({ message: 'Not authorized to access lab tests' });
    }
    
    // Apply filters if provided
    if (req.query.status) {
      query.status = req.query.status;
    }
    
    if (req.query.patientId && (role === 'admin' || role === 'doctor' || role === 'lab_manager')) {
      query.patient = req.query.patientId;
    }
    
    if (req.query.doctorId && (role === 'admin' || role === 'lab_manager')) {
      query.doctor = req.query.doctorId;
    }
    
    if (req.query.urgency) {
      query.urgency = req.query.urgency;
    }
    
    const labTests = await LabTest.find(query)
      .populate('patient', 'firstName lastName email')
      .populate('doctor', 'firstName lastName specialization')
      .populate('labManager', 'firstName lastName')
      .sort({ createdAt: -1 });
      
    res.json(labTests);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get lab test by ID
// @route   GET /api/lab-tests/:id
// @access  Private
const getLabTestById = async (req, res) => {
  try {
    const labTest = await LabTest.findById(req.params.id)
      .populate('patient', 'firstName lastName email phone')
      .populate('doctor', 'firstName lastName specialization')
      .populate('labManager', 'firstName lastName');
      
    if (!labTest) {
      return res.status(404).json({ message: 'Lab test not found' });
    }
    
    // Check if the user has permission to view this lab test
    if (
      req.user.role !== 'admin' && 
      req.user.role !== 'lab_manager' &&
      labTest.doctor?.toString() !== req.user.id &&
      labTest.patient.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: 'Not authorized to view this lab test' });
    }
    
    res.json(labTest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create lab test request
// @route   POST /api/lab-tests
// @access  Private
const createLabTest = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { testType, doctorId, scheduledDate, notes, urgency } = req.body;
    
    // If regular user is creating a lab test, they can only create for themselves
    let patientId = req.user.id;
    
    // Admin, doctor, or lab manager can create lab tests for any patient
    if ((req.user.role === 'admin' || req.user.role === 'doctor' || req.user.role === 'lab_manager') && req.body.patientId) {
      patientId = req.body.patientId;
    }
    
    // Create the lab test
    const labTest = new LabTest({
      patient: patientId,
      testType,
      doctor: doctorId || null,
      scheduledDate: scheduledDate || null,
      notes,
      urgency: urgency || 'routine',
      status: scheduledDate ? 'scheduled' : 'requested'
    });
    
    await labTest.save();
    
    res.status(201).json(labTest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update lab test
// @route   PUT /api/lab-tests/:id
// @access  Private
const updateLabTest = async (req, res) => {
  try {
    const { status, results, scheduledDate, notes, reportFile, labManagerId } = req.body;
    
    // Find the lab test
    const labTest = await LabTest.findById(req.params.id);
    
    if (!labTest) {
      return res.status(404).json({ message: 'Lab test not found' });
    }
    
    // Check permissions based on role and status change
    if (req.user.role === 'user' && req.user.id !== labTest.patient.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this lab test' });
    }
    
    // Regular users can only cancel their own lab test requests
    if (req.user.role === 'user') {
      if (status && status !== 'cancelled') {
        return res.status(403).json({ message: 'Patients can only cancel lab test requests' });
      }
      
      if (status === 'cancelled' && labTest.status !== 'requested') {
        return res.status(403).json({ message: 'Cannot cancel lab test that is already in progress' });
      }
    }
    
    // Lab managers can update all fields
    if (req.user.role === 'lab_manager') {
      if (status) labTest.status = status;
      if (results) labTest.results = results;
      if (scheduledDate) labTest.scheduledDate = scheduledDate;
      if (notes) labTest.notes = notes;
      if (reportFile) labTest.reportFile = reportFile;
      
      // Assign lab manager if not already assigned
      if (!labTest.labManager) {
        labTest.labManager = req.user.id;
      }
    } 
    // Doctors can update some fields
    else if (req.user.role === 'doctor') {
      if (notes) labTest.notes = notes;
      if (urgency) labTest.urgency = urgency;
    } 
    // Admin can update all fields
    else if (req.user.role === 'admin') {
      if (status) labTest.status = status;
      if (results) labTest.results = results;
      if (scheduledDate) labTest.scheduledDate = scheduledDate;
      if (notes) labTest.notes = notes;
      if (reportFile) labTest.reportFile = reportFile;
      if (labManagerId) labTest.labManager = labManagerId;
    }
    // Users can only cancel
    else if (req.user.role === 'user' && status === 'cancelled') {
      labTest.status = 'cancelled';
    }
    
    const updatedLabTest = await labTest.save();
    
    res.json(updatedLabTest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete lab test
// @route   DELETE /api/lab-tests/:id
// @access  Private
const deleteLabTest = async (req, res) => {
  try {
    console.log('Delete lab test request received for ID:', req.params.id);
    console.log('User role:', req.user.role, 'User ID:', req.user.id);
    
    const labTest = await LabTest.findById(req.params.id);
    
    if (!labTest) {
      console.log('Lab test not found with ID:', req.params.id);
      return res.status(404).json({ message: 'Lab test not found' });
    }
    
    console.log('Found lab test:', labTest._id, 'Status:', labTest.status);
    console.log('Patient ID on test:', labTest.patient.toString());
    
    // Allow users to delete their own lab tests if they are in requested, scheduled, or cancelled status
    if (req.user.role === 'user') {
      // Check if the lab test belongs to the user
      if (labTest.patient.toString() !== req.user.id) {
        console.log('Authorization failed - patient ID mismatch');
        return res.status(403).json({ message: 'Not authorized to delete this lab test' });
      }
      
      // Regular users can only delete tests that are in these statuses
      if (!['requested', 'scheduled', 'cancelled'].includes(labTest.status)) {
        console.log('Cannot delete lab test with status:', labTest.status);
        return res.status(400).json({ message: 'Cannot delete lab tests that are in progress or completed' });
      }
      
      console.log('User authorized to delete their own lab test');
    } 
    // For admins and lab managers, maintain existing rules
    else if (req.user.role === 'admin' || req.user.role === 'lab_manager') {
      // Prevent deletion of completed tests (for admins/lab managers only)
      if (labTest.status === 'completed') {
        console.log('Admin/lab manager cannot delete completed test');
        return res.status(400).json({ message: 'Cannot delete completed lab tests' });
      }
      console.log('Admin/lab manager authorized to delete lab test');
    }
    // Other roles are not allowed to delete
    else {
      console.log('Authorization failed - invalid role');
      return res.status(403).json({ message: 'Not authorized' });
    }
    
    console.log('Deleting lab test...');
    await labTest.deleteOne();
    
    console.log('Lab test deleted successfully');
    res.json({ message: 'Lab test removed', success: true, id: req.params.id });
  } catch (error) {
    console.error('Error deleting lab test:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Submit lab test results
// @route   POST /api/lab-tests/:id/results
// @access  Private/LabManager
const submitLabResults = async (req, res) => {
  try {
    console.log('submitLabResults called with ID:', req.params.id);
    console.log('Request body:', req.body);
    console.log('User role:', req.user?.role);
    
    const { summary, parameters, interpretation, recommendations, vitalSigns } = req.body;
    
    if (req.user.role !== 'lab_manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to submit lab results' });
    }
    
    const labTest = await LabTest.findById(req.params.id);
    
    if (!labTest) {
      return res.status(404).json({ message: 'Lab test not found' });
    }
    
    // Clean vital signs data - remove empty strings
    const cleanVitalSigns = {};
    if (vitalSigns) {
      if (vitalSigns.bloodGroup && vitalSigns.bloodGroup.trim()) {
        cleanVitalSigns.bloodGroup = vitalSigns.bloodGroup;
      }
      if (vitalSigns.hemoglobinPercentage !== undefined && vitalSigns.hemoglobinPercentage !== '') {
        cleanVitalSigns.hemoglobinPercentage = vitalSigns.hemoglobinPercentage;
      }
      if (vitalSigns.hemoglobinLevel && vitalSigns.hemoglobinLevel.trim()) {
        cleanVitalSigns.hemoglobinLevel = vitalSigns.hemoglobinLevel;
      }
      if (vitalSigns.sugarLevel !== undefined && vitalSigns.sugarLevel !== '') {
        cleanVitalSigns.sugarLevel = vitalSigns.sugarLevel;
      }
      if (vitalSigns.bloodPressure) {
        const bp = {};
        if (vitalSigns.bloodPressure.systolic !== undefined && vitalSigns.bloodPressure.systolic !== '') {
          bp.systolic = vitalSigns.bloodPressure.systolic;
        }
        if (vitalSigns.bloodPressure.diastolic !== undefined && vitalSigns.bloodPressure.diastolic !== '') {
          bp.diastolic = vitalSigns.bloodPressure.diastolic;
        }
        if (Object.keys(bp).length > 0) {
          cleanVitalSigns.bloodPressure = bp;
        }
      }
      if (vitalSigns.heartRate) {
        const hr = {};
        if (vitalSigns.heartRate.beatsPerMinute !== undefined && vitalSigns.heartRate.beatsPerMinute !== '') {
          hr.beatsPerMinute = vitalSigns.heartRate.beatsPerMinute;
        }
        if (vitalSigns.heartRate.level && vitalSigns.heartRate.level.trim()) {
          hr.level = vitalSigns.heartRate.level;
        }
        if (Object.keys(hr).length > 0) {
          cleanVitalSigns.heartRate = hr;
        }
      }
    }
    
    // Update the lab test with results
    labTest.results = {
      summary,
      parameters,
      vitalSigns: cleanVitalSigns,
      interpretation,
      recommendations
    };
    labTest.status = 'completed';
    labTest.completedBy = req.user.id;
    labTest.completedDate = new Date();
    labTest.labManager = req.user.id;
    
    await labTest.save();
    
    const updatedLabTest = await LabTest.findById(req.params.id)
      .populate('patient', 'firstName lastName email')
      .populate('doctor', 'firstName lastName specialization')
      .populate('labManager', 'firstName lastName')
      .populate('completedBy', 'firstName lastName');
    
    res.json(updatedLabTest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update lab test results
// @route   PUT /api/lab-tests/:id/results
// @access  Private/LabManager
const updateLabResults = async (req, res) => {
  try {
    const { summary, parameters, interpretation, recommendations, vitalSigns } = req.body;
    
    if (req.user.role !== 'lab_manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update lab results' });
    }
    
    const labTest = await LabTest.findById(req.params.id);
    
    if (!labTest) {
      return res.status(404).json({ message: 'Lab test not found' });
    }
    
    if (!labTest.results) {
      return res.status(400).json({ message: 'No results found to update' });
    }
    
    // Clean vital signs data - remove empty strings
    let cleanVitalSigns = labTest.results.vitalSigns || {};
    if (vitalSigns) {
      cleanVitalSigns = {};
      if (vitalSigns.bloodGroup && vitalSigns.bloodGroup.trim()) {
        cleanVitalSigns.bloodGroup = vitalSigns.bloodGroup;
      }
      if (vitalSigns.hemoglobinPercentage !== undefined && vitalSigns.hemoglobinPercentage !== '') {
        cleanVitalSigns.hemoglobinPercentage = vitalSigns.hemoglobinPercentage;
      }
      if (vitalSigns.hemoglobinLevel && vitalSigns.hemoglobinLevel.trim()) {
        cleanVitalSigns.hemoglobinLevel = vitalSigns.hemoglobinLevel;
      }
      if (vitalSigns.sugarLevel !== undefined && vitalSigns.sugarLevel !== '') {
        cleanVitalSigns.sugarLevel = vitalSigns.sugarLevel;
      }
      if (vitalSigns.bloodPressure) {
        const bp = {};
        if (vitalSigns.bloodPressure.systolic !== undefined && vitalSigns.bloodPressure.systolic !== '') {
          bp.systolic = vitalSigns.bloodPressure.systolic;
        }
        if (vitalSigns.bloodPressure.diastolic !== undefined && vitalSigns.bloodPressure.diastolic !== '') {
          bp.diastolic = vitalSigns.bloodPressure.diastolic;
        }
        if (Object.keys(bp).length > 0) {
          cleanVitalSigns.bloodPressure = bp;
        }
      }
      if (vitalSigns.heartRate) {
        const hr = {};
        if (vitalSigns.heartRate.beatsPerMinute !== undefined && vitalSigns.heartRate.beatsPerMinute !== '') {
          hr.beatsPerMinute = vitalSigns.heartRate.beatsPerMinute;
        }
        if (vitalSigns.heartRate.level && vitalSigns.heartRate.level.trim()) {
          hr.level = vitalSigns.heartRate.level;
        }
        if (Object.keys(hr).length > 0) {
          cleanVitalSigns.heartRate = hr;
        }
      }
    }
    
    // Update the results
    labTest.results = {
      summary: summary || labTest.results.summary,
      parameters: parameters || labTest.results.parameters,
      vitalSigns: cleanVitalSigns,
      interpretation: interpretation || labTest.results.interpretation,
      recommendations: recommendations || labTest.results.recommendations
    };
    
    await labTest.save();
    
    const updatedLabTest = await LabTest.findById(req.params.id)
      .populate('patient', 'firstName lastName email')
      .populate('doctor', 'firstName lastName specialization')
      .populate('labManager', 'firstName lastName')
      .populate('completedBy', 'firstName lastName');
    
    res.json(updatedLabTest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete lab test results
// @route   DELETE /api/lab-tests/:id/results
// @access  Private/LabManager
const deleteLabResults = async (req, res) => {
  try {
    if (req.user.role !== 'lab_manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete lab results' });
    }
    
    const labTest = await LabTest.findById(req.params.id);
    
    if (!labTest) {
      return res.status(404).json({ message: 'Lab test not found' });
    }
    
    if (!labTest.results) {
      return res.status(400).json({ message: 'No results found to delete' });
    }
    
    // Clear the results and reset status
    labTest.results = undefined;
    labTest.status = 'in-progress';
    labTest.completedBy = undefined;
    labTest.completedDate = undefined;
    
    await labTest.save();
    
    res.json({ message: 'Lab results deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Search lab tests
// @route   GET /api/lab-tests/search
// @access  Private/LabManager
const searchLabTests = async (req, res) => {
  try {
    const { query, status, urgency, testType, patientName } = req.query;
    
    if (req.user.role !== 'lab_manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to search lab tests' });
    }
    
    let searchQuery = {};
    
    // Build search query
    if (status) {
      searchQuery.status = status;
    }
    
    if (urgency) {
      searchQuery.urgency = urgency;
    }
    
    if (testType) {
      searchQuery.testType = { $regex: testType, $options: 'i' };
    }
    
    // If general query is provided, search across multiple fields
    if (query) {
      searchQuery.$or = [
        { testType: { $regex: query, $options: 'i' } },
        { notes: { $regex: query, $options: 'i' } },
        { 'results.summary': { $regex: query, $options: 'i' } }
      ];
    }
    
    let labTests = await LabTest.find(searchQuery)
      .populate('patient', 'firstName lastName email')
      .populate('doctor', 'firstName lastName specialization')
      .populate('labManager', 'firstName lastName')
      .populate('completedBy', 'firstName lastName')
      .sort({ createdAt: -1 });
    
    // Filter by patient name if provided
    if (patientName) {
      labTests = labTests.filter(test => {
        const fullName = `${test.patient.firstName} ${test.patient.lastName}`.toLowerCase();
        return fullName.includes(patientName.toLowerCase());
      });
    }
    
    res.json(labTests);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getAllLabTests,
  getLabTestById,
  createLabTest,
  updateLabTest,
  deleteLabTest,
  submitLabResults,
  updateLabResults,
  deleteLabResults,
  searchLabTests
};
