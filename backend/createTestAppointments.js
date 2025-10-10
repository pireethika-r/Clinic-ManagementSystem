const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');
const DoctorSchedule = require('./models/DoctorSchedule');
const Appointment = require('./models/Appointment');

async function createTestAppointments() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // Find the test doctor
    const testDoctor = await User.findOne({ email: 'doctor.test@hosmitel.com' });
    if (!testDoctor) {
      console.log('Test doctor not found!');
      return;
    }
    
    console.log(`Found test doctor: Dr. ${testDoctor.firstName} ${testDoctor.lastName}`);
    
    // Create a schedule for the test doctor
    let schedule = await DoctorSchedule.findOne({ doctor: testDoctor._id });
    
    if (!schedule) {
      console.log('Creating schedule for test doctor...');
      schedule = new DoctorSchedule({
        doctor: testDoctor._id,
        dayOfWeek: 'Monday',
        startTime: '09:00',
        endTime: '17:00',
        timeSlots: [
          { startTime: '09:00', endTime: '10:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
          { startTime: '10:00', endTime: '11:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
          { startTime: '11:00', endTime: '12:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
          { startTime: '14:00', endTime: '15:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true },
          { startTime: '15:00', endTime: '16:00', maxAppointments: 2, currentAppointments: 0, isAvailable: true }
        ],
        location: 'Room 205',
        isActive: true
      });
      
      await schedule.save();
      console.log('Schedule created successfully');
    }
    
    // Get some patients
    const patients = await User.find({ role: 'user' }).limit(3);
    console.log(`Found ${patients.length} patients`);
    
    // Create appointments for today and upcoming days
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfterTomorrow = new Date(today);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
    
    const appointmentDates = [today, tomorrow, dayAfterTomorrow];
    const appointmentData = [
      {
        reasonForVisit: 'Annual physical examination',
        status: 'completed',
        notes: 'Patient is in good health. Recommended yearly follow-up.'
      },
      {
        reasonForVisit: 'Follow-up consultation for hypertension',
        status: 'scheduled',
        notes: 'Monitor blood pressure and medication effects.'
      },
      {
        reasonForVisit: 'Preventive care screening',
        status: 'scheduled',
        notes: 'Routine screening appointment.'
      }
    ];
    
    // Check if appointments already exist for this doctor
    const existingAppointments = await Appointment.find({ doctor: testDoctor._id });
    console.log(`Doctor already has ${existingAppointments.length} appointments`);
    
    if (existingAppointments.length < 3) {
      console.log('Creating sample appointments...');
      
      for (let i = 0; i < Math.min(3, patients.length); i++) {
        const appointment = new Appointment({
          patient: patients[i]._id,
          doctor: testDoctor._id,
          schedule: schedule._id,
          date: appointmentDates[i],
          timeSlot: {
            startTime: schedule.timeSlots[i].startTime,
            endTime: schedule.timeSlots[i].endTime
          },
          reasonForVisit: appointmentData[i].reasonForVisit,
          status: appointmentData[i].status,
          notes: appointmentData[i].notes
        });
        
        await appointment.save();
        console.log(`Created appointment with ${patients[i].firstName} ${patients[i].lastName} for ${appointmentDates[i].toDateString()}`);
      }
    }
    
    // Show final summary for the test doctor
    const finalAppointments = await Appointment.find({ doctor: testDoctor._id })
      .populate('patient', 'firstName lastName email')
      .sort({ date: 1 });
    
    console.log(`\n=== Test Doctor Appointments (${finalAppointments.length} total) ===`);
    finalAppointments.forEach(apt => {
      console.log(`- ${apt.patient.firstName} ${apt.patient.lastName} on ${apt.date.toDateString()} (${apt.status}) - ${apt.reasonForVisit}`);
    });
    
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
    process.exit(0);
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createTestAppointments();
