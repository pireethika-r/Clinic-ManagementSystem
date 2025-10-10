const mongoose = require('mongoose');
require('dotenv').config();

async function checkAppointments() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    const User = require('./models/User');
    const Appointment = require('./models/Appointment');
    const DoctorSchedule = require('./models/DoctorSchedule');
    
    // Check users
    const doctors = await User.find({ role: 'doctor' }).select('firstName lastName specialization role');
    const patients = await User.find({ role: 'user' }).select('firstName lastName role');
    
    console.log(`\n=== USERS ===`);
    console.log(`Doctors: ${doctors.length}`);
    doctors.forEach(doc => {
      console.log(`- Dr. ${doc.firstName} ${doc.lastName} (${doc.specialization || 'General'})`);
    });
    
    console.log(`\nPatients: ${patients.length}`);
    patients.forEach(patient => {
      console.log(`- ${patient.firstName} ${patient.lastName}`);
    });
    
    // Check schedules
    const schedules = await DoctorSchedule.find().populate('doctor', 'firstName lastName');
    console.log(`\n=== SCHEDULES ===`);
    console.log(`Doctor Schedules: ${schedules.length}`);
    schedules.forEach(schedule => {
      const doctorName = schedule.doctor ? `Dr. ${schedule.doctor.firstName} ${schedule.doctor.lastName}` : 'Unknown Doctor';
      console.log(`- ${doctorName} - ${schedule.dayOfWeek} (${schedule.timeSlots.length} slots)`);
    });
    
    // Check appointments
    const appointments = await Appointment.find()
      .populate('patient', 'firstName lastName')
      .populate('doctor', 'firstName lastName');
      
    console.log(`\n=== APPOINTMENTS ===`);
    console.log(`Total Appointments: ${appointments.length}`);
    appointments.forEach(apt => {
      const patientName = apt.patient ? `${apt.patient.firstName} ${apt.patient.lastName}` : 'Unknown Patient';
      const doctorName = apt.doctor ? `Dr. ${apt.doctor.firstName} ${apt.doctor.lastName}` : 'Unknown Doctor';
      console.log(`- ${patientName} with ${doctorName} on ${apt.date.toDateString()} (${apt.status})`);
    });
    
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkAppointments();
