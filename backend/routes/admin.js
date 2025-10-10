const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  getAllUsers,
  getUserById,
  createProfessionalUser,
  updateUser,
  deleteUser,
  getSystemOverview
} = require('../controllers/adminController');
const { protect, adminOnly, professionalAccess, appointmentManagerOnly } = require('../middleware/auth');

// Validation for creating professional users
const createUserValidation = [
  body('firstName').notEmpty().withMessage('First name is required'),
  body('lastName').notEmpty().withMessage('Last name is required'),
  body('email').isEmail().withMessage('Please enter a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['doctor', 'pharmacist', 'lab_manager', 'appointment_manager']).withMessage('Invalid role'),
  body('phone').notEmpty().withMessage('Phone number is required'),
  body('department').notEmpty().withMessage('Department is required'),
  body('specialization').if(body('role').equals('doctor')).notEmpty().withMessage('Specialization is required for doctors'),
  body('licenseNumber').if(body('role').equals('doctor')).notEmpty().withMessage('License number is required for doctors')
];

// Routes with different access levels
router.get('/overview', protect, adminOnly, getSystemOverview);
router.get('/users', protect, professionalAccess, getAllUsers); // Allow appointment managers to access user data
router.get('/users/:id', protect, professionalAccess, getUserById); // Allow appointment managers to access user data
router.post('/users', protect, adminOnly, createUserValidation, createProfessionalUser);
router.put('/users/:id', protect, adminOnly, updateUser);
router.delete('/users/:id', protect, adminOnly, deleteUser);

module.exports = router;
