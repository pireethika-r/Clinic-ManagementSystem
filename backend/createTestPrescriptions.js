const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');
const Prescription = require('./models/Prescription');

async function createTestPrescriptions() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // Find test doctor and patients
    const testDoctor = await User.findOne({ email: 'doctor.test@hosmitel.com' });
    const patients = await User.find({ role: 'user' }).limit(3);
    
    if (!testDoctor) {
      console.log('Test doctor not found!');
      return;
    }
    
    if (patients.length === 0) {
      console.log('No patients found!');
      return;
    }
    
    console.log(`Found test doctor: Dr. ${testDoctor.firstName} ${testDoctor.lastName}`);
    console.log(`Found ${patients.length} patients`);
    
    // Check if prescriptions already exist
    const existingPrescriptions = await Prescription.find({ doctor: testDoctor._id });
    console.log(`Doctor already has ${existingPrescriptions.length} prescriptions`);
    
    if (existingPrescriptions.length < 3) {
      console.log('Creating sample prescriptions...');
      
      const testPrescriptions = [
        {
          patient: patients[0]._id,
          diagnosis: 'Hypertension',
          symptoms: 'High blood pressure, headaches, dizziness',
          medications: [
            {
              name: 'Lisinopril',
              dosage: '10mg',
              frequency: 'Once daily',
              duration: '30 days',
              instructions: 'Take with or without food, preferably at the same time each day'
            }
          ],
          instructions: 'Monitor blood pressure regularly. Return if symptoms worsen.',
          status: 'pending'
        },
        {
          patient: patients[1]._id,
          diagnosis: 'Type 2 Diabetes',
          symptoms: 'Increased thirst, frequent urination, fatigue',
          medications: [
            {
              name: 'Metformin',
              dosage: '500mg',
              frequency: 'Twice daily',
              duration: '90 days',
              instructions: 'Take with meals to reduce stomach upset'
            },
            {
              name: 'Glimepiride',
              dosage: '2mg',
              frequency: 'Once daily',
              duration: '90 days',
              instructions: 'Take 30 minutes before breakfast'
            }
          ],
          instructions: 'Follow diabetic diet and exercise regularly. Monitor blood sugar levels.',
          status: 'pending'
        },
        {
          patient: patients[2]._id,
          diagnosis: 'Bacterial Infection',
          symptoms: 'Fever, sore throat, swollen lymph nodes',
          medications: [
            {
              name: 'Amoxicillin',
              dosage: '500mg',
              frequency: 'Three times daily',
              duration: '7 days',
              instructions: 'Complete the full course even if feeling better'
            },
            {
              name: 'Ibuprofen',
              dosage: '400mg',
              frequency: 'As needed',
              duration: '5 days',
              instructions: 'Take with food to prevent stomach irritation'
            }
          ],
          instructions: 'Rest and stay hydrated. Return if fever persists after 3 days.',
          status: 'processed',
          processedAt: new Date(),
          processedBy: null // Will be set if there's a pharmacist
        }
      ];
      
      for (let i = 0; i < testPrescriptions.length; i++) {
        const prescriptionData = testPrescriptions[i];
        prescriptionData.doctor = testDoctor._id;
        
        const prescription = new Prescription(prescriptionData);
        await prescription.save();
        
        const patient = patients.find(p => p._id.toString() === prescriptionData.patient.toString());
        console.log(`Created prescription for ${patient.firstName} ${patient.lastName} - ${prescriptionData.diagnosis}`);
      }
    }
    
    // Show final summary
    const finalPrescriptions = await Prescription.find({ doctor: testDoctor._id })
      .populate('patient', 'firstName lastName')
      .sort({ createdAt: -1 });
    
    console.log(`\n=== Test Doctor Prescriptions (${finalPrescriptions.length} total) ===`);
    finalPrescriptions.forEach(presc => {
      console.log(`- ${presc.patient.firstName} ${presc.patient.lastName}: ${presc.diagnosis} (${presc.status}) - ${presc.medications.length} medication(s)`);
    });
    
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
    process.exit(0);
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createTestPrescriptions();
