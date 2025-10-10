const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();
const User = require('./models/User');

async function checkUserCredentials() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // Get all users with their emails and roles
    const users = await User.find({}, 'firstName lastName email role');
    
    console.log('\n=== ALL USERS ===');
    users.forEach(user => {
      console.log(`${user.firstName} ${user.lastName} - ${user.email} (${user.role})`);
    });
    
    // Create a test doctor account with known credentials if needed
    const testDoctorEmail = 'doctor.test@hosmitel.com';
    const existingTestDoctor = await User.findOne({ email: testDoctorEmail });
    
    if (!existingTestDoctor) {
      console.log('\nCreating test doctor account...');
      const hashedPassword = await bcrypt.hash('password123', 10);
      
      const testDoctor = new User({
        firstName: 'Dr. Test',
        lastName: 'Doctor',
        email: testDoctorEmail,
        password: hashedPassword,
        phone: '123-456-7890',
        role: 'doctor',
        specialization: 'General Medicine',
        department: 'General Medicine',
        licenseNumber: 'TEST123',
        employeeId: 'TEST001',
        isActive: true
      });
      
      await testDoctor.save();
      console.log(`Created test doctor: ${testDoctor.email} / password123`);
    } else {
      console.log(`\nTest doctor already exists: ${testDoctorEmail}`);
    }
    
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
    process.exit(0);
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkUserCredentials();
