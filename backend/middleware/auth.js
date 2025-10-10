const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect routes - verify JWT token
const protect = async (req, res, next) => {
  let token;
  
  console.log('Auth middleware - Headers:', req.headers.authorization);

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];
      console.log('Token extracted:', token ? 'Token present' : 'No token');

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from token
      req.user = await User.findById(decoded.id).select('-password');
      console.log('User found:', req.user ? `${req.user.firstName} ${req.user.lastName} (${req.user.role})` : 'No user');

      if (!req.user) {
        return res.status(401).json({ message: 'User not found' });
      }

      if (!req.user.isActive) {
        return res.status(401).json({ message: 'Account is deactivated' });
      }

      next();
    } catch (error) {
      console.error(error);
      res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
};

// Role-based access control
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Role ${req.user.role} is not authorized to access this resource` 
      });
    }

    next();
  };
};

// Admin only access
const adminOnly = authorize('admin');

// Professional roles access (doctor, pharmacist, lab_manager, appointment_manager)
const professionalAccess = authorize('admin', 'doctor', 'pharmacist', 'lab_manager', 'appointment_manager');

// Doctor only access
const doctorOnly = authorize('admin', 'doctor');

// Pharmacist only access
const pharmacistOnly = authorize('admin', 'pharmacist');

// Lab manager only access
const labManagerOnly = authorize('admin', 'lab_manager');

// Appointment manager only access
const appointmentManagerOnly = authorize('admin', 'appointment_manager');

module.exports = {
  protect,
  authorize,
  adminOnly,
  professionalAccess,
  doctorOnly,
  pharmacistOnly,
  labManagerOnly,
  appointmentManagerOnly
};
