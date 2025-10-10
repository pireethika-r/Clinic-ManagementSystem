const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  getAllAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  deleteAppointment,
  getDoctorAvailableTimeSlots,
  addToQueue,
  removeFromQueue,
  getQueue,
  reorderQueue
} = require('../controllers/appointmentController');
const { protect, adminOnly, appointmentManagerOnly } = require('../middleware/auth');

// Validation for creating appointments
const createAppointmentValidation = [
  body('doctorId').isMongoId().withMessage('Invalid doctor ID'),
  body('scheduleId').isMongoId().withMessage('Invalid schedule ID'),
  body('date').isDate().withMessage('Valid date is required'),
  body('timeSlotIndex').isInt({ min: 0 }).withMessage('Valid time slot index is required'),
  body('reasonForVisit').notEmpty().withMessage('Reason for visit is required')
];

// Validation for updating appointment status
const updateAppointmentValidation = [
  body('status').optional().isIn(['scheduled', 'completed', 'cancelled', 'no-show']).withMessage('Invalid status')
];

// All routes require authentication
router.use(protect);

// Routes
router.get('/', getAllAppointments);
router.get('/queue', getQueue);
router.get('/availability/:doctorId', getDoctorAvailableTimeSlots);
router.get('/:id', getAppointmentById);
router.post('/', createAppointmentValidation, createAppointment);
router.put('/:id', updateAppointmentValidation, updateAppointment);
router.put('/:id/queue/add', addToQueue);
router.put('/:id/queue/remove', removeFromQueue);
router.put('/queue/reorder', reorderQueue);

// Delete route requires admin or appointment manager
router.delete('/:id', deleteAppointment);

module.exports = router;
