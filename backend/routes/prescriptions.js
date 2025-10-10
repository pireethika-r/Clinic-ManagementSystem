const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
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
} = require('../controllers/prescriptionController');
const { protect, doctorOnly, professionalAccess } = require('../middleware/auth');

// Validation rules for prescription
const prescriptionValidation = [
  body('patientId').notEmpty().withMessage('Patient ID is required'),
  body('diagnosis').notEmpty().withMessage('Diagnosis is required'),
  body('symptoms').notEmpty().withMessage('Symptoms are required'),
  body('medications').isArray({ min: 1 }).withMessage('At least one medication is required'),
  body('medications.*.name').notEmpty().withMessage('Medication name is required'),
  body('medications.*.dosage').notEmpty().withMessage('Medication dosage is required'),
  body('medications.*.frequency').notEmpty().withMessage('Medication frequency is required'),
  body('medications.*.duration').notEmpty().withMessage('Medication duration is required')
];

// All routes require authentication
router.use(protect);

// Routes
router.get('/stats', doctorOnly, getPrescriptionStats);
router.get('/patient/:patientId', professionalAccess, getPrescriptionsByPatient);
router.get('/', professionalAccess, getAllPrescriptions);
router.get('/:id', professionalAccess, getPrescriptionById);
router.post('/', doctorOnly, prescriptionValidation, createPrescription);
router.put('/:id', doctorOnly, prescriptionValidation, updatePrescription);
router.put('/:id/accept', professionalAccess, acceptPrescription);
router.put('/:id/reject', professionalAccess, rejectPrescription);
router.put('/:id/process', professionalAccess, processPrescription);
router.delete('/:id', doctorOnly, deletePrescription);

module.exports = router;
