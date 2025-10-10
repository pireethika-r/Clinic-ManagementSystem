const mongoose = require('mongoose');
require('dotenv').config();

async function checkDoctors() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    const User = require('./models/User');
    const doctors = await User.find({ role: 'doctor' }).select('firstName lastName specialization department role isActive');
    
    console.log('Doctors in database:', doctors.length);
    doctors.forEach(doc => {
      console.log(`- Dr. ${doc.firstName} ${doc.lastName} (${doc.specialization || 'General Medicine'}) - Active: ${doc.isActive}`);
    });
    
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkDoctors();
