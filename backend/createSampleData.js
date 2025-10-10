const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');
const DoctorSchedule = require('./models/DoctorSchedule');
const Appointment = require('./models/Appointment');

async function createSampleData() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // Get existing doctors and users
    const doctors = await User.find({ role: 'doctor' });
    const patients = await User.find({ role: 'user' });
    
    console.log(`Found ${doctors.length} doctors and ${patients.length} patients`);
    
    if (doctors.length === 0) {
      console.log('No doctors found. Creating sample doctors...');
      
      // Create sample doctors
      const sampleDoctors = [
        {
          firstName: 'John',
          lastName: 'Smith',
          email: 'dr.john@hosmitel.com',
          password: '$2a$10$xxx', // You'll need to hash this properly
          role: 'doctor',
          specialization: 'Cardiology',
          department: 'Cardiology',
          licenseNumber: 'MD123456',
          employeeId: 'DOC001'
        },
        {
          firstName: 'Sarah',
          lastName: 'Johnson',
          email: 'dr.sarah@hosmitel.com',
          password: '$2a$10$xxx',
          role: 'doctor',
          specialization: 'Neurology',
          department: 'Neurology',
          licenseNumber: 'MD123457',
          employeeId: 'DOC002'
        }
      ];
      
      for (const doctorData of sampleDoctors) {
        const doctor = new User(doctorData);
        await doctor.save();
        console.log(`Created doctor: Dr. ${doctor.firstName} ${doctor.lastName}`);
      }
    }
    
    if (patients.length === 0) {
      console.log('No patients found. Creating sample patients...');
      
      // Create sample patients
      const samplePatients = [
        {
          firstName: 'Alice',
          lastName: 'Brown',
          email: 'alice.brown@email.com',
          password: '$2a$10$xxx',
          role: 'user',
          phone: '123-456-7890',
          dateOfBirth: new Date('1985-05-15')
        },
        {
          firstName: 'Bob',
          lastName: 'Wilson',
          email: 'bob.wilson@email.com',
          password: '$2a$10$xxx',
          role: 'user',
          phone: '123-456-7891',
          dateOfBirth: new Date('1978-09-22')
        },
        {
          firstName: 'Carol',
          lastName: 'Davis',
          email: 'carol.davis@email.com',
          password: '$2a$10$xxx',
          role: 'user',
          phone: '123-456-7892',
          dateOfBirth: new Date('1990-12-03')
        }
      ];
      
      for (const patientData of samplePatients) {
        const patient = new User(patientData);
        await patient.save();
        console.log(`Created patient: ${patient.firstName} ${patient.lastName}`);
      }
    }
    
    // Refresh doctors and patients after potential creation
    const allDoctors = await User.find({ role: 'doctor' });
    const allPatients = await User.find({ role: 'user' });
    
    // Create doctor schedules if they don't exist
    for (const doctor of allDoctors) {
      const existingSchedule = await DoctorSchedule.findOne({ doctor: doctor._id });
      
      if (!existingSchedule) {
        console.log(`Creating schedule for Dr. ${doctor.firstName} ${doctor.lastName}`);
        
        const schedule = new DoctorSchedule({
          doctor: doctor._id,
          dayOfWeek: 'Monday',
          startTime: '09:00',
          endTime: '17:00',
          timeSlots: [
            { startTime: '09:00', endTime: '10:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
            { startTime: '10:00', endTime: '11:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
            { startTime: '11:00', endTime: '12:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
            { startTime: '14:00', endTime: '15:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
            { startTime: '15:00', endTime: '16:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
            { startTime: '16:00', endTime: '17:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true }
          ],
          location: 'Room 101',
          isActive: true
        });
        
        await schedule.save();
      }
    }
    
    // Create sample appointments
    const existingAppointments = await Appointment.find();
    console.log(`Found ${existingAppointments.length} existing appointments`);
    
    if (existingAppointments.length < 5 && allDoctors.length > 0 && allPatients.length > 0) {
      console.log('Creating sample appointments...');
      
      const schedules = await DoctorSchedule.find({ isActive: true });
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const sampleAppointments = [];
      
      // Create appointments for the first few doctors and patients
      for (let i = 0; i < Math.min(3, allDoctors.length); i++) {
        const doctor = allDoctors[i];
        const schedule = schedules.find(s => s.doctor.toString() === doctor._id.toString());
        
        if (schedule) {
          for (let j = 0; j < Math.min(2, allPatients.length); j++) {
            const patient = allPatients[j];
            
            const appointment = new Appointment({
              patient: patient._id,
              doctor: doctor._id,
              schedule: schedule._id,
              date: j === 0 ? today : tomorrow,
              timeSlot: {
                startTime: schedule.timeSlots[j % schedule.timeSlots.length].startTime,
                endTime: schedule.timeSlots[j % schedule.timeSlots.length].endTime
              },
              reasonForVisit: j === 0 ? 'Regular checkup' : 'Follow-up consultation',
              status: j === 0 ? 'completed' : 'scheduled',
              notes: 'Sample appointment for testing'
            });
            
            await appointment.save();
            console.log(`Created appointment: ${patient.firstName} ${patient.lastName} with Dr. ${doctor.firstName} ${doctor.lastName}`);
          }
        }
      }
    }
    
    // Display summary
    const finalDoctors = await User.find({ role: 'doctor' });
    const finalPatients = await User.find({ role: 'user' });
    const finalAppointments = await Appointment.find();
    const finalSchedules = await DoctorSchedule.find();
    
    console.log('\n=== FINAL SUMMARY ===');
    console.log(`Doctors: ${finalDoctors.length}`);
    console.log(`Patients: ${finalPatients.length}`);
    console.log(`Schedules: ${finalSchedules.length}`);
    console.log(`Appointments: ${finalAppointments.length}`);
    
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
    process.exit(0);
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createSampleData();
