const AdminUser = require('../models/AdminUser');
const bcrypt = require('bcryptjs');

const initializeAdmin = async () => {
  try {
    console.log('Initializing admin user...');

    // Check if admin user already exists
    const existingAdmin = await AdminUser.findOne({ username: 'admin' });
    
    if (!existingAdmin) {
      // Hash default password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('admin', salt);

      // Create default admin user
      await AdminUser.create({
        username: 'admin',
        password: hashedPassword
      });
      
      console.log('Default admin user created: username: admin, password: admin');
      console.log('IMPORTANT: Please change the default password after first login!');
    } else {
      console.log('Admin user already exists');
    }

    console.log('Admin initialization completed!');
  } catch (error) {
    console.error('Error initializing admin user:', error.message);
  }
};

module.exports = initializeAdmin;