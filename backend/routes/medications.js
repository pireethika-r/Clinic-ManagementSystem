const express = require('express');
const router = express.Router();
const { protect, pharmacistOnly } = require('../middleware/auth');
const medicationController = require('../controllers/medicationController');

// Get all medications (filtered if query params provided)
router.get('/', protect, medicationController.getMedications);

// Get specific medication by ID
router.get('/:id', protect, medicationController.getMedicationById);

// Create new medication (admin or pharmacist only)
router.post('/', protect, pharmacistOnly, medicationController.createMedication);

// Update medication (admin or pharmacist only)
router.put('/:id', protect, pharmacistOnly, medicationController.updateMedication);

// Delete medication (admin or pharmacist only)
router.delete('/:id', protect, pharmacistOnly, medicationController.deleteMedication);

// Update medication stock (admin or pharmacist only)
router.patch('/:id/stock', protect, pharmacistOnly, medicationController.updateStock);

module.exports = router;
