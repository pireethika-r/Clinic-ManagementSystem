const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { 
  getAllDoctorSchedules,
  getDoctorScheduleById,
  createDoctorSchedule,
  updateDoctorSchedule,
  deleteDoctorSchedule,
  getDoctorAvailability
} = require('../controllers/scheduleController');
const { protect, adminOnly } = require('../middleware/auth');

// Validation for creating doctor schedules
const createScheduleValidation = [
  body('doctor').isMongoId().withMessage('Invalid doctor ID'),
  body('dayOfWeek').isIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']).withMessage('Invalid day of week'),
  body('timeSlots').isArray().withMessage('Time slots must be an array'),
  body('timeSlots.*.startTime').notEmpty().withMessage('Start time is required'),
  body('timeSlots.*.endTime').notEmpty().withMessage('End time is required'),
  body('location').notEmpty().withMessage('Location is required')
];

// Validation for updating doctor schedules
const updateScheduleValidation = [
  body('timeSlots').optional().isArray().withMessage('Time slots must be an array'),
  body('timeSlots.*.startTime').optional().notEmpty().withMessage('Start time is required'),
  body('timeSlots.*.endTime').optional().notEmpty().withMessage('End time is required'),
  body('location').optional().notEmpty().withMessage('Location is required'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

// All routes require admin authentication
router.use(protect);
router.use(adminOnly);

// Routes
router.get('/', getAllDoctorSchedules);
router.get('/:id', getDoctorScheduleById);
router.get('/availability/:doctorId', getDoctorAvailability);
router.post('/', createScheduleValidation, createDoctorSchedule);
router.put('/:id', updateScheduleValidation, updateDoctorSchedule);
router.delete('/:id', deleteDoctorSchedule);

module.exports = router;
