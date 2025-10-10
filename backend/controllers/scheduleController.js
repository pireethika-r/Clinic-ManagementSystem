const { validationResult } = require('express-validator');
const DoctorSchedule = require('../models/DoctorSchedule');
const User = require('../models/User');
const Appointment = require('../models/Appointment');

// @desc    Get all doctor schedules
// @route   GET /api/admin/schedules
// @access  Private/Admin
const getAllDoctorSchedules = async (req, res) => {
  try {
    const { doctorId } = req.query;
    
    let query = {};
    if (doctorId) {
      query.doctor = doctorId;
    }
    
    const schedules = await DoctorSchedule.find(query)
      .populate('doctor', 'firstName lastName email specialization')
      .sort({ 'doctor': 1, 'dayOfWeek': 1 });
      
    res.json(schedules);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get doctor schedule by ID
// @route   GET /api/admin/schedules/:id
// @access  Private/Admin
const getDoctorScheduleById = async (req, res) => {
  try {
    const schedule = await DoctorSchedule.findById(req.params.id)
      .populate('doctor', 'firstName lastName email specialization');
      
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }
    
    res.json(schedule);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create doctor schedule
// @route   POST /api/admin/schedules
// @access  Private/Admin
const createDoctorSchedule = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { doctor, dayOfWeek, timeSlots, location, notes } = req.body;
    
    // Check if doctor exists and is a doctor
    const doctorUser = await User.findById(doctor);
    if (!doctorUser || doctorUser.role !== 'doctor') {
      return res.status(400).json({ message: 'Invalid doctor ID' });
    }
    
    // Check if schedule already exists for this doctor and day
    const existingSchedule = await DoctorSchedule.findOne({ doctor, dayOfWeek });
    if (existingSchedule) {
      return res.status(400).json({ message: `Schedule for this doctor on ${dayOfWeek} already exists` });
    }
    
    const schedule = await DoctorSchedule.create({
      doctor,
      dayOfWeek,
      timeSlots,
      location,
      notes,
      isActive: true
    });
    
    res.status(201).json(schedule);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update doctor schedule
// @route   PUT /api/admin/schedules/:id
// @access  Private/Admin
const updateDoctorSchedule = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { timeSlots, location, notes, isActive } = req.body;
    
    // Find schedule and update it
    const schedule = await DoctorSchedule.findById(req.params.id);
    
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }
    
    // Update fields
    if (timeSlots) schedule.timeSlots = timeSlots;
    if (location) schedule.location = location;
    if (notes !== undefined) schedule.notes = notes;
    if (isActive !== undefined) schedule.isActive = isActive;
    
    const updatedSchedule = await schedule.save();
    
    res.json(updatedSchedule);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete doctor schedule
// @route   DELETE /api/admin/schedules/:id
// @access  Private/Admin
const deleteDoctorSchedule = async (req, res) => {
  try {
    const schedule = await DoctorSchedule.findById(req.params.id);
    
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }
    
    // Check if there are any future appointments for this schedule
    const futureAppointments = await Appointment.find({
      schedule: schedule._id,
      date: { $gte: new Date() },
      status: { $in: ['scheduled'] }
    });
    
    if (futureAppointments.length > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete schedule with future appointments',
        appointmentCount: futureAppointments.length
      });
    }
    
    await schedule.deleteOne();
    
    res.json({ message: 'Schedule removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get schedule availability for a doctor
// @route   GET /api/admin/schedules/availability/:doctorId
// @access  Private/Admin
const getDoctorAvailability = async (req, res) => {
  try {
    const { doctorId } = req.params;
    
    // Check if doctor exists and is a doctor
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(400).json({ message: 'Invalid doctor ID' });
    }
    
    const schedules = await DoctorSchedule.find({ 
      doctor: doctorId,
      isActive: true 
    });
    
    res.json(schedules);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getAllDoctorSchedules,
  getDoctorScheduleById,
  createDoctorSchedule,
  updateDoctorSchedule,
  deleteDoctorSchedule,
  getDoctorAvailability
};
