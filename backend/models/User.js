const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'doctor', 'pharmacist', 'lab_manager', 'appointment_manager'],
    default: 'user'
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required']
  },
  address: {
    street: String,
    city: String,
    state: String,
    zipCode: String
  },
  dateOfBirth: {
    type: Date
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other']
  },
  // Doctor specific fields
  specialization: {
    type: String,
    required: function() { return this.role === 'doctor'; }
  },
  licenseNumber: {
    type: String,
    required: function() { return this.role === 'doctor'; }
  },
  // General professional fields
  department: {
    type: String,
    required: function() { 
      return ['doctor', 'pharmacist', 'lab_manager', 'appointment_manager'].includes(this.role); 
    }
  },
  employeeId: {
    type: String,
    unique: true,
    sparse: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  profileImage: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    next();
  }
  
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate employee ID for professional roles
userSchema.pre('save', function(next) {
  if (this.isNew && ['doctor', 'pharmacist', 'lab_manager', 'appointment_manager'].includes(this.role) && !this.employeeId) {
    const rolePrefix = {
      doctor: 'DOC',
      pharmacist: 'PHAR',
      lab_manager: 'LAB',
      appointment_manager: 'APT'
    };
    
    this.employeeId = `${rolePrefix[this.role]}${Date.now().toString().slice(-6)}`;
  }
  next();
});

module.exports = mongoose.model('User', userSchema);
