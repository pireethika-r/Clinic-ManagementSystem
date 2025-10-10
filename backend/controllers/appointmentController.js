const { validationResult } = require('express-validator');
const Appointment = require('../models/Appointment');
const DoctorSchedule = require('../models/DoctorSchedule');
const User = require('../models/User');

// @desc    Get all appointments
// @route   GET /api/appointments
// @access  Private
const getAllAppointments = async (req, res) => {
  try {
    const { userId, role } = req.user;
    
    let query = {};
    
    // Filter appointments based on user role
    if (role === 'user') {
      // Regular users can only see their own appointments
      query.patient = userId;
    } else if (role === 'doctor') {
      // Doctors can only see appointments assigned to them
      query.doctor = userId;
    } else if (role === 'appointment_manager') {
      // Appointment managers can see all appointments
      // No additional query needed
    } else if (role !== 'admin') {
      // Other roles shouldn't access appointments
      return res.status(403).json({ message: 'Not authorized to access appointments' });
    }
    
    // Apply filters if provided
    if (req.query.status) {
      query.status = req.query.status;
    }
    
    if (req.query.date) {
      const date = new Date(req.query.date);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);
      
      query.date = {
        $gte: date,
        $lt: nextDay
      };
    }
    
    if (req.query.doctorId && (role === 'admin' || role === 'appointment_manager')) {
      query.doctor = req.query.doctorId;
    }
    
    if (req.query.patientId && (role === 'admin' || role === 'appointment_manager' || role === 'doctor')) {
      query.patient = req.query.patientId;
    }
    
    const appointments = await Appointment.find(query)
      .populate('patient', 'firstName lastName email phone')
      .populate('doctor', 'firstName lastName specialization')
      .populate('schedule', 'location')
      .sort({ date: 1 });
      
    res.json(appointments);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get appointment by ID
// @route   GET /api/appointments/:id
// @access  Private
const getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'firstName lastName email phone address')
      .populate('doctor', 'firstName lastName specialization')
      .populate('schedule', 'location');
      
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    // Check if the user has permission to view this appointment
    if (
      req.user.role !== 'admin' && 
      req.user.role !== 'appointment_manager' &&
      appointment.doctor.toString() !== req.user.id &&
      appointment.patient.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: 'Not authorized to view this appointment' });
    }
    
    res.json(appointment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create new appointment
// @route   POST /api/appointments
// @access  Private
const createAppointment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { doctorId, scheduleId, date, timeSlotIndex, reasonForVisit, notes } = req.body;
    
    // If regular user is creating an appointment, they can only create for themselves
    let patientId = req.user.id;
    
    // Admin or appointment_manager can create appointments for any patient
    if ((req.user.role === 'admin' || req.user.role === 'appointment_manager') && req.body.patientId) {
      patientId = req.body.patientId;
    }
    
    // Validate the doctor exists
    const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
    if (!doctor) {
      return res.status(400).json({ message: 'Invalid doctor' });
    }
    
    // Validate the schedule exists and belongs to the doctor
    const schedule = await DoctorSchedule.findOne({ 
      _id: scheduleId, 
      doctor: doctorId,
      isActive: true
    });
    
    if (!schedule) {
      return res.status(400).json({ message: 'Invalid or inactive schedule' });
    }
    
    // Validate the time slot exists
    if (timeSlotIndex < 0 || timeSlotIndex >= schedule.timeSlots.length) {
      return res.status(400).json({ message: 'Invalid time slot' });
    }
    
    const timeSlot = schedule.timeSlots[timeSlotIndex];
    
    // Check if the time slot is available
    if (!timeSlot.isAvailable || timeSlot.currentAppointments >= timeSlot.maxAppointments) {
      return res.status(400).json({ message: 'Selected time slot is not available' });
    }
    
    // Create the appointment
    const appointment = new Appointment({
      patient: patientId,
      doctor: doctorId,
      schedule: scheduleId,
      date,
      timeSlot: {
        startTime: timeSlot.startTime,
        endTime: timeSlot.endTime
      },
      reasonForVisit,
      notes
    });
    
    await appointment.save();
    
    // Update the time slot availability
    timeSlot.currentAppointments += 1;
    if (timeSlot.currentAppointments >= timeSlot.maxAppointments) {
      timeSlot.isAvailable = false;
    }
    
    schedule.timeSlots[timeSlotIndex] = timeSlot;
    await schedule.save();
    
    res.status(201).json(appointment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update appointment status
// @route   PUT /api/appointments/:id
// @access  Private
const updateAppointment = async (req, res) => {
  try {
    const { status, notes, followUp } = req.body;
    
    // Find the appointment
    const appointment = await Appointment.findById(req.params.id);
    
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    // Check permissions
    const isOwner = appointment.patient.toString() === req.user.id;
    const isDoctor = appointment.doctor.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    const isAppointmentManager = req.user.role === 'appointment_manager';
    
    if (!isOwner && !isDoctor && !isAdmin && !isAppointmentManager) {
      return res.status(403).json({ message: 'Not authorized to update this appointment' });
    }
    
    // Restrict what regular users can update
    if (isOwner && !isAdmin && !isAppointmentManager && !isDoctor) {
      if (status && status !== 'cancelled') {
        return res.status(403).json({ 
          message: 'Patients can only cancel appointments, not change to other statuses' 
        });
      }
    }
    
    // Update fields
    if (status) appointment.status = status;
    if (notes) appointment.notes = notes;
    if (followUp) appointment.followUp = followUp;
    
    // If appointment is cancelled, free up the time slot
    if (status === 'cancelled' || status === 'no-show') {
      const schedule = await DoctorSchedule.findById(appointment.schedule);
      
      if (schedule) {
        // Find matching time slot
        const timeSlotIndex = schedule.timeSlots.findIndex(
          slot => slot.startTime === appointment.timeSlot.startTime && 
                 slot.endTime === appointment.timeSlot.endTime
        );
        
        if (timeSlotIndex !== -1) {
          // Decrement current appointments and set available if needed
          schedule.timeSlots[timeSlotIndex].currentAppointments -= 1;
          if (schedule.timeSlots[timeSlotIndex].currentAppointments < schedule.timeSlots[timeSlotIndex].maxAppointments) {
            schedule.timeSlots[timeSlotIndex].isAvailable = true;
          }
          
          await schedule.save();
        }
      }
    }
    
    const updatedAppointment = await appointment.save();
    
    res.json(updatedAppointment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete appointment
// @route   DELETE /api/appointments/:id
// @access  Private/Admin
const deleteAppointment = async (req, res) => {
  try {
    // Only admin or appointment manager can delete appointments
    if (req.user.role !== 'admin' && req.user.role !== 'appointment_manager') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    
    const appointment = await Appointment.findById(req.params.id);
    
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    // Free up the time slot
    const schedule = await DoctorSchedule.findById(appointment.schedule);
    
    if (schedule) {
      // Find matching time slot
      const timeSlotIndex = schedule.timeSlots.findIndex(
        slot => slot.startTime === appointment.timeSlot.startTime && 
               slot.endTime === appointment.timeSlot.endTime
      );
      
      if (timeSlotIndex !== -1) {
        // Decrement current appointments and set available if needed
        schedule.timeSlots[timeSlotIndex].currentAppointments -= 1;
        if (schedule.timeSlots[timeSlotIndex].currentAppointments < schedule.timeSlots[timeSlotIndex].maxAppointments) {
          schedule.timeSlots[timeSlotIndex].isAvailable = true;
        }
        
        await schedule.save();
      }
    }
    
    await appointment.deleteOne();
    
    res.json({ message: 'Appointment removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get doctor available time slots
// @route   GET /api/appointments/availability/:doctorId
// @access  Private
const getDoctorAvailableTimeSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ message: 'Date parameter is required' });
    }
    
    const requestedDate = new Date(date);
    const dayOfWeek = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(requestedDate);
    
    // Get doctor's schedule for the day
    const schedule = await DoctorSchedule.findOne({
      doctor: doctorId,
      dayOfWeek,
      isActive: true
    });
    
    if (!schedule) {
      return res.json({ available: false, message: 'No schedule available for this day', timeSlots: [] });
    }
    
    // Filter available time slots
    const availableTimeSlots = schedule.timeSlots
      .map((slot, index) => ({
        ...slot.toObject(),
        index
      }))
      .filter(slot => slot.isAvailable && slot.currentAppointments < slot.maxAppointments);
    
    res.json({
      available: availableTimeSlots.length > 0,
      scheduleId: schedule._id,
      dayOfWeek,
      location: schedule.location,
      timeSlots: availableTimeSlots
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Add appointment to queue
// @route   PUT /api/appointments/:id/queue/add
// @access  Private
const addToQueue = async (req, res) => {
  try {
    console.log('Add to queue request for appointment:', req.params.id);
    console.log('User:', req.user);
    
    if (!req.user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    
    const appointment = await Appointment.findById(req.params.id);
    
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    // Check if appointment is scheduled
    if (appointment.status !== 'scheduled') {
      return res.status(400).json({ message: 'Only scheduled appointments can be added to queue' });
    }
    
    // Check if already in queue
    if (appointment.inQueue) {
      return res.status(400).json({ message: 'Appointment is already in queue' });
    }
    
    // Get current queue count for this doctor today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const queueCount = await Appointment.countDocuments({
      doctor: appointment.doctor,
      date: {
        $gte: today,
        $lt: tomorrow
      },
      inQueue: true
    });
    
    // Update appointment
    appointment.inQueue = true;
    appointment.queuePosition = queueCount + 1;
    appointment.queuedAt = new Date();
    
    await appointment.save();
    
    // Populate and return the updated appointment
    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('patient', 'firstName lastName email phone')
      .populate('doctor', 'firstName lastName specialization');
    
    res.json({
      message: 'Appointment added to queue successfully',
      appointment: populatedAppointment
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Remove appointment from queue
// @route   PUT /api/appointments/:id/queue/remove
// @access  Private
const removeFromQueue = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    // Check if appointment is in queue
    if (!appointment.inQueue) {
      return res.status(400).json({ message: 'Appointment is not in queue' });
    }
    
    const removedPosition = appointment.queuePosition;
    
    // Remove from queue
    appointment.inQueue = false;
    appointment.queuePosition = null;
    appointment.queuedAt = null;
    
    await appointment.save();
    
    // Update queue positions for appointments after the removed one
    if (removedPosition) {
      await Appointment.updateMany(
        {
          doctor: appointment.doctor,
          inQueue: true,
          queuePosition: { $gt: removedPosition }
        },
        {
          $inc: { queuePosition: -1 }
        }
      );
    }
    
    res.json({
      message: 'Appointment removed from queue successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get queue for a specific doctor or all doctors
// @route   GET /api/appointments/queue
// @access  Private
const getQueue = async (req, res) => {
  try {
    console.log('Queue request received:', req.query);
    console.log('User:', req.user);
    
    if (!req.user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    
    const { userId, role } = req.user;
    const { doctorId, date } = req.query;
    
    let query = { inQueue: true };
    
    // Filter by role
    if (role === 'doctor') {
      query.doctor = userId;
    } else if (doctorId && (role === 'admin' || role === 'appointment_manager')) {
      query.doctor = doctorId;
    }
    
    // Filter by date (default to today)
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);
    
    query.date = {
      $gte: targetDate,
      $lt: nextDay
    };
    
    const queueAppointments = await Appointment.find(query)
      .populate('patient', 'firstName lastName email phone')
      .populate('doctor', 'firstName lastName specialization')
      .sort({ queuePosition: 1, queuedAt: 1 });
    
    res.json(queueAppointments);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update queue positions
// @route   PUT /api/appointments/queue/reorder
// @access  Private
const reorderQueue = async (req, res) => {
  try {
    const { appointmentIds } = req.body; // Array of appointment IDs in new order
    
    if (!Array.isArray(appointmentIds)) {
      return res.status(400).json({ message: 'appointmentIds must be an array' });
    }
    
    // Update positions based on array index
    const updatePromises = appointmentIds.map((appointmentId, index) => 
      Appointment.findByIdAndUpdate(
        appointmentId,
        { queuePosition: index + 1 },
        { new: true }
      )
    );
    
    await Promise.all(updatePromises);
    
    res.json({ message: 'Queue reordered successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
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
};
