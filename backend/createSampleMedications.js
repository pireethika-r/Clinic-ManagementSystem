const mongoose = require('mongoose');
const Medication = require('./models/Medication');
require('dotenv').config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

const sampleMedications = [
  {
    name: 'Paracetamol',
    genericName: 'Acetaminophen',
    category: 'Painkiller',
    dosage: '500mg',
    form: 'Tablet',
    quantity: 100,
    price: 5.99,
    batchNumber: 'PAR001',
    expiryDate: new Date('2025-12-31'),
    manufacturer: 'PharmaCorp',
    description: 'Pain relief and fever reducer',
    reorderLevel: 20
  },
  {
    name: 'Amoxicillin',
    genericName: 'Amoxicillin',
    category: 'Antibiotic',
    dosage: '250mg',
    form: 'Capsule',
    quantity: 50,
    price: 12.50,
    batchNumber: 'AMX001',
    expiryDate: new Date('2025-08-15'),
    manufacturer: 'MediPharm',
    description: 'Broad-spectrum antibiotic',
    reorderLevel: 15
  },
  {
    name: 'Ibuprofen',
    genericName: 'Ibuprofen',
    category: 'Anti-inflammatory',
    dosage: '400mg',
    form: 'Tablet',
    quantity: 75,
    price: 8.99,
    batchNumber: 'IBU001',
    expiryDate: new Date('2026-03-20'),
    manufacturer: 'HealthCare Plus',
    description: 'Anti-inflammatory pain reliever',
    reorderLevel: 25
  },
  {
    name: 'Lisinopril',
    genericName: 'Lisinopril',
    category: 'Antihypertensive',
    dosage: '10mg',
    form: 'Tablet',
    quantity: 30,
    price: 15.75,
    batchNumber: 'LIS001',
    expiryDate: new Date('2025-11-10'),
    manufacturer: 'CardioMed',
    description: 'ACE inhibitor for high blood pressure',
    reorderLevel: 10
  },
  {
    name: 'Metformin',
    genericName: 'Metformin HCl',
    category: 'Diabetes medication',
    dosage: '500mg',
    form: 'Tablet',
    quantity: 60,
    price: 18.99,
    batchNumber: 'MET001',
    expiryDate: new Date('2025-09-30'),
    manufacturer: 'DiabetesCare',
    description: 'Type 2 diabetes medication',
    reorderLevel: 20
  },
  {
    name: 'Cough Syrup',
    genericName: 'Dextromethorphan',
    category: 'Respiratory',
    dosage: '15mg/5ml',
    form: 'Syrup',
    quantity: 25,
    price: 9.99,
    batchNumber: 'CSY001',
    expiryDate: new Date('2025-06-15'),
    manufacturer: 'RespiCare',
    description: 'Cough suppressant syrup',
    reorderLevel: 10
  },
  {
    name: 'Vitamin D3',
    genericName: 'Cholecalciferol',
    category: 'Vitamin/Supplement',
    dosage: '1000 IU',
    form: 'Capsule',
    quantity: 90,
    price: 11.99,
    batchNumber: 'VIT001',
    expiryDate: new Date('2026-12-31'),
    manufacturer: 'VitaHealth',
    description: 'Vitamin D3 supplement',
    reorderLevel: 30
  },
  {
    name: 'Hydrocortisone Cream',
    genericName: 'Hydrocortisone',
    category: 'Anti-inflammatory',
    dosage: '1%',
    form: 'Cream',
    quantity: 40,
    price: 7.50,
    batchNumber: 'HYD001',
    expiryDate: new Date('2025-04-30'),
    manufacturer: 'DermaCare',
    description: 'Topical anti-inflammatory cream',
    reorderLevel: 15
  }
];

const createSampleMedications = async () => {
  try {
    await connectDB();
    
    // Clear existing medications (optional)
    console.log('Clearing existing medications...');
    await Medication.deleteMany({});
    
    // Insert sample medications
    console.log('Creating sample medications...');
    const createdMedications = await Medication.insertMany(sampleMedications);
    
    console.log(`\n=== CREATED MEDICATIONS ===`);
    createdMedications.forEach(med => {
      console.log(`${med.name} (${med.form}) - ${med.category} - Qty: ${med.quantity} - $${med.price}`);
    });
    
    console.log(`\nTotal medications created: ${createdMedications.length}`);
    
  } catch (error) {
    console.error('Error creating sample medications:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
};

// Run the script
createSampleMedications();
