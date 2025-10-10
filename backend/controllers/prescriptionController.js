const { validationResult } = require('express-validator');
const Prescription = require('../models/Prescription');
const User = require('../models/User');
const Appointment = require('../models/Appointment');

// @desc    Get all prescriptions
// @route   GET /api/prescriptions
// @access  Private (Doctor, Admin, Patient for their own)
const getAllPrescriptions = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    let query = {};
    
    // Filter prescriptions based on user role
    if (role === 'user') {
      // Regular users can only see their own prescriptions
      query.patient = userId;
    } else if (role === 'doctor') {
      // Doctors can only see prescriptions they created
      query.doctor = userId;
    } else if (role === 'pharmacist') {
      // Pharmacists can see all prescriptions (no additional filter needed)
      // This allows them to process any prescription
    } else if (role !== 'admin' && role !== 'appointment_manager') {
      // Other roles shouldn't access prescriptions
      return res.status(403).json({ message: 'Not authorized to access prescriptions' });
    }
    
    // Apply additional filters
    if (req.query.patientId && (role === 'admin' || role === 'appointment_manager' || role === 'doctor' || role === 'pharmacist')) {
      query.patient = req.query.patientId;
    }
    
    if (req.query.doctorId && (role === 'admin' || role === 'appointment_manager' || role === 'pharmacist')) {
      query.doctor = req.query.doctorId;
    }
    
    if (req.query.appointmentId) {
      query.appointment = req.query.appointmentId;
    }
    
    // Date range filtering
    if (req.query.startDate || req.query.endDate) {
      query.createdAt = {};
      if (req.query.startDate) {
        query.createdAt.$gte = new Date(req.query.startDate);
      }
      if (req.query.endDate) {
        query.createdAt.$lte = new Date(req.query.endDate);
      }
    }
    
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const prescriptions = await Prescription.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);
    
    const total = await Prescription.countDocuments(query);
    
    res.json({
      prescriptions,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get prescription by ID
// @route   GET /api/prescriptions/:id
// @access  Private
const getPrescriptionById = async (req, res) => {
  try {
    const { userId, role } = req.user;
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    
    // Check authorization
    if (role === 'user' && prescription.patient._id.toString() !== userId) {
      return res.status(403).json({ message: 'Not authorized to view this prescription' });
    }
    
    if (role === 'doctor' && prescription.doctor._id.toString() !== userId) {
      return res.status(403).json({ message: 'Not authorized to view this prescription' });
    }
    
    res.json(prescription);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create new prescription
// @route   POST /api/prescriptions
// @access  Private (Doctor only)
const createPrescription = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation errors', 
        errors: errors.array() 
      });
    }
    
    const { userId, role } = req.user;
    
    // Only doctors can create prescriptions
    if (role !== 'doctor') {
      return res.status(403).json({ message: 'Only doctors can create prescriptions' });
    }
    
    const {
      patientId,
      appointmentId,
      diagnosis,
      symptoms,
      medications,
      instructions,
      followUpDate,
      notes
    } = req.body;
    
    // Verify patient exists
    const patient = await User.findById(patientId);
    if (!patient || patient.role !== 'user') {
      return res.status(404).json({ message: 'Patient not found' });
    }
    
    // Verify appointment exists and belongs to this doctor (if provided)
    if (appointmentId) {
      const appointment = await Appointment.findById(appointmentId);
      if (!appointment) {
        return res.status(404).json({ message: 'Appointment not found' });
      }
      if (appointment.doctor.toString() !== userId) {
        return res.status(403).json({ message: 'Not authorized for this appointment' });
      }
    }
    
    // Create prescription
    const prescription = new Prescription({
      patient: patientId,
      doctor: userId,
      appointment: appointmentId,
      diagnosis,
      symptoms,
      medications,
      instructions,
      followUpDate,
      notes
    });
    
    const savedPrescription = await prescription.save();
    await savedPrescription.populate([
      { path: 'patient', select: 'firstName lastName email phone dateOfBirth gender' },
      { path: 'doctor', select: 'firstName lastName specialization licenseNumber' }
    ]);
    
    res.status(201).json(savedPrescription);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update prescription
// @route   PUT /api/prescriptions/:id
// @access  Private (Doctor who created it only)
const updatePrescription = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation errors', 
        errors: errors.array() 
      });
    }
    
    const { userId, role } = req.user;
    
    // Only doctors can update prescriptions
    if (role !== 'doctor') {
      return res.status(403).json({ message: 'Only doctors can update prescriptions' });
    }
    
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    
    // Check if the doctor is the one who created this prescription
    if (prescription.doctor._id.toString() !== userId) {
      return res.status(403).json({ message: 'Not authorized to update this prescription' });
    }
    
    const {
      diagnosis,
      symptoms,
      medications,
      instructions,
      followUpDate,
      notes
    } = req.body;
    
    // Update prescription
    prescription.diagnosis = diagnosis || prescription.diagnosis;
    prescription.symptoms = symptoms || prescription.symptoms;
    prescription.medications = medications || prescription.medications;
    prescription.instructions = instructions || prescription.instructions;
    prescription.followUpDate = followUpDate || prescription.followUpDate;
    prescription.notes = notes || prescription.notes;
    
    const updatedPrescription = await prescription.save();
    
    res.json(updatedPrescription);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete prescription (soft delete)
// @route   DELETE /api/prescriptions/:id
// @access  Private (Doctor who created it only)
const deletePrescription = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    // Only doctors can delete prescriptions
    if (role !== 'doctor') {
      return res.status(403).json({ message: 'Only doctors can delete prescriptions' });
    }
    
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    
    // Check if the doctor is the one who created this prescription
    if (prescription.doctor._id.toString() !== userId) {
      return res.status(403).json({ message: 'Not authorized to delete this prescription' });
    }
    
    // Soft delete
    prescription.isActive = false;
    await prescription.save();
    
    res.json({ message: 'Prescription deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get prescriptions for a specific patient
// @route   GET /api/prescriptions/patient/:patientId
// @access  Private (Doctor, Admin, Patient themselves)
const getPrescriptionsByPatient = async (req, res) => {
  try {
    const { userId, role } = req.user;
    const { patientId } = req.params;
    
    // Check authorization
    if (role === 'user' && userId !== patientId) {
      return res.status(403).json({ message: 'Not authorized to view prescriptions for this patient' });
    }
    
    if (role === 'doctor') {
      // Doctors can only see prescriptions they created for this patient
      const prescriptions = await Prescription.find({ 
        patient: patientId, 
        doctor: userId,
        isActive: true 
      }).sort({ createdAt: -1 });
      
      return res.json(prescriptions);
    }
    
    // Admin, appointment_manager, and pharmacist can see all prescriptions for the patient
    if (role === 'admin' || role === 'appointment_manager' || role === 'pharmacist') {
      const prescriptions = await Prescription.find({ 
        patient: patientId,
        isActive: true 
      }).sort({ createdAt: -1 });
      
      return res.json(prescriptions);
    }
    
    // Patient can see their own prescriptions
    const prescriptions = await Prescription.find({ 
      patient: patientId,
      isActive: true 
    }).sort({ createdAt: -1 });
    
    res.json(prescriptions);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get prescriptions statistics for doctor
// @route   GET /api/prescriptions/stats
// @access  Private (Doctor only)
const getPrescriptionStats = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    if (role !== 'doctor') {
      return res.status(403).json({ message: 'Only doctors can access prescription statistics' });
    }
    
    const startDate = req.query.startDate ? new Date(req.query.startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endDate = req.query.endDate ? new Date(req.query.endDate) : new Date();
    
    const stats = await Prescription.aggregate([
      {
        $match: {
          doctor: mongoose.Types.ObjectId(userId),
          createdAt: { $gte: startDate, $lte: endDate },
          isActive: true
        }
      },
      {
        $group: {
          _id: null,
          totalPrescriptions: { $sum: 1 },
          uniquePatients: { $addToSet: "$patient" },
          totalMedications: { $sum: { $size: "$medications" } },
          averageMedicationsPerPrescription: { $avg: { $size: "$medications" } }
        }
      },
      {
        $project: {
          _id: 0,
          totalPrescriptions: 1,
          uniquePatients: { $size: "$uniquePatients" },
          totalMedications: 1,
          averageMedicationsPerPrescription: { $round: ["$averageMedicationsPerPrescription", 2] }
        }
      }
    ]);
    
    const result = stats[0] || {
      totalPrescriptions: 0,
      uniquePatients: 0,
      totalMedications: 0,
      averageMedicationsPerPrescription: 0
    };
    
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Accept prescription
// @route   PUT /api/prescriptions/:id/accept
// @access  Private (Pharmacist, Admin)
const acceptPrescription = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    // Only pharmacists and admins can accept prescriptions
    if (role !== 'pharmacist' && role !== 'admin') {
      return res.status(403).json({ message: 'Only pharmacists can accept prescriptions' });
    }
    
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    
    // Check if prescription is in pending status
    if (prescription.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending prescriptions can be accepted' });
    }
    
    // Update prescription status
    prescription.status = 'accepted';
    prescription.reviewedBy = userId;
    prescription.reviewedAt = new Date();
    prescription.processingNotes = req.body.processingNotes || '';
    
    const updatedPrescription = await prescription.save();
    
    res.json({
      message: 'Prescription accepted successfully',
      prescription: updatedPrescription
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Reject prescription
// @route   PUT /api/prescriptions/:id/reject
// @access  Private (Pharmacist, Admin)
const rejectPrescription = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    // Only pharmacists and admins can reject prescriptions
    if (role !== 'pharmacist' && role !== 'admin') {
      return res.status(403).json({ message: 'Only pharmacists can reject prescriptions' });
    }
    
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    
    // Check if prescription is in pending status
    if (prescription.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending prescriptions can be rejected' });
    }
    
    // Rejection reason is required
    if (!req.body.rejectionReason) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }
    
    // Update prescription status
    prescription.status = 'rejected';
    prescription.reviewedBy = userId;
    prescription.reviewedAt = new Date();
    prescription.rejectionReason = req.body.rejectionReason;
    prescription.processingNotes = req.body.processingNotes || '';
    
    const updatedPrescription = await prescription.save();
    
    res.json({
      message: 'Prescription rejected successfully',
      prescription: updatedPrescription
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Process prescription
// @route   PUT /api/prescriptions/:id/process
// @access  Private (Pharmacist, Admin)
const processPrescription = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    // Only pharmacists and admins can process prescriptions
    if (role !== 'pharmacist' && role !== 'admin') {
      return res.status(403).json({ message: 'Only pharmacists can process prescriptions' });
    }
    
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    
    // Check if prescription is accepted (can only process accepted prescriptions)
    if (prescription.status !== 'accepted') {
      return res.status(400).json({ message: 'Only accepted prescriptions can be processed' });
    }
    
    // Update prescription status
    prescription.status = 'processed';
    prescription.processedBy = userId;
    prescription.processedAt = new Date();
    prescription.processingNotes = req.body.processingNotes || '';
    
    const updatedPrescription = await prescription.save();
    
    res.json({
      message: 'Prescription processed successfully',
      prescription: updatedPrescription
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getAllPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescription,
  deletePrescription,
  getPrescriptionsByPatient,
  getPrescriptionStats,
  acceptPrescription,
  rejectPrescription,
  processPrescription
};
