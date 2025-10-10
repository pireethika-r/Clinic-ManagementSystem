const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  getAllLabTests,
  getLabTestById,
  createLabTest,
  updateLabTest,
  deleteLabTest,
  submitLabResults,
  updateLabResults,
  deleteLabResults,
  searchLabTests
} = require('../controllers/labController');
const { protect } = require('../middleware/auth');

// Validation for creating lab test requests
const createLabTestValidation = [
  body('testType').notEmpty().withMessage('Test type is required'),
  body('patientId').optional().isMongoId().withMessage('Invalid patient ID'),
  body('doctorId').optional().isMongoId().withMessage('Invalid doctor ID'),
  body('scheduledDate').optional().isDate().withMessage('Valid scheduled date is required'),
  body('urgency').optional().isIn(['routine', 'urgent', 'emergency']).withMessage('Invalid urgency level')
];

// Validation for updating lab test
const updateLabTestValidation = [
  body('status').optional().isIn(['requested', 'scheduled', 'sample-collected', 'in-progress', 'completed', 'cancelled']).withMessage('Invalid status'),
  body('scheduledDate').optional().isDate().withMessage('Valid scheduled date is required'),
  body('labManagerId').optional().isMongoId().withMessage('Invalid lab manager ID')
];

// Validation for submitting lab results
const submitLabResultsValidation = [
  body('summary').notEmpty().withMessage('Result summary is required'),
  body('parameters').optional().isArray().withMessage('Parameters must be an array'),
  body('parameters.*.name').optional().notEmpty().withMessage('Parameter name is required'),
  body('parameters.*.value').optional().notEmpty().withMessage('Parameter value is required'),
  body('interpretation').optional().isString().withMessage('Interpretation must be a string'),
  body('recommendations').optional().isString().withMessage('Recommendations must be a string')
];

// All routes require authentication
router.use(protect);

// Routes
router.get('/search', searchLabTests);
router.get('/', getAllLabTests);
router.get('/:id', getLabTestById);
router.post('/', createLabTestValidation, createLabTest);
router.put('/:id', updateLabTestValidation, updateLabTest);
router.delete('/:id', deleteLabTest);

// Lab results routes
router.post('/:id/results', (req, res, next) => {
  console.log('POST /:id/results route hit with ID:', req.params.id);
  next();
}, submitLabResultsValidation, submitLabResults);
router.put('/:id/results', submitLabResultsValidation, updateLabResults);
router.delete('/:id/results', deleteLabResults);

// Debug route to test if routes are working
router.get('/test', (req, res) => {
  res.json({ message: 'Lab routes are working!' });
});

module.exports = router;
