# Hospital Management System (MERN Stack)

A comprehensive hospital management system built with the MERN stack (MongoDB, Express.js, React, Node.js) featuring role-based authentication and specialized dashboards for different user types.

## Features

### 🔐 Authentication & Authorization
- JWT-based authentication
- Role-based access control
- Secure user registration and login
- Profile management with update/delete functionality

### 👥 User Roles
1. **Patient (User)** - Default role for registered users
2. **Admin** - System administrator with full access
3. **Doctor** - Medical practitioners with patient management access
4. **Pharmacist** - Pharmacy staff with medication management
5. **Lab Manager** - Laboratory staff with test management
6. **Appointment Manager** - Staff managing appointment scheduling

### 🏥 System Components

#### Admin Dashboard
- System overview with statistics
- User management (add/edit/delete professional users)
- Role assignment and permissions
- System monitoring and analytics

#### Doctor Dashboard
- Patient management
- Appointment scheduling
- Prescription writing
- Medical records access
- Lab results review

#### Pharmacist Dashboard
- Prescription processing
- Drug inventory management
- Medication dispensing
- Drug information database

#### Lab Manager Dashboard
- Test order management
- Result entry and reporting
- Equipment management
- Lab workflow optimization

#### Appointment Manager Dashboard
- Appointment scheduling
- Doctor availability management
- Patient booking management
- Calendar integration

#### Patient Dashboard
- Profile management
- Appointment booking
- Medical history viewing
- Prescription tracking

## Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM for MongoDB
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing
- **express-validator** - Input validation
- **cors** - Cross-origin resource sharing
- **dotenv** - Environment variable management

### Frontend
- **React** - Frontend library
- **React Router** - Navigation and routing
- **Tailwind CSS** - Styling and UI components
- **Axios** - HTTP client
- **Context API** - State management

## Installation & Setup

### Prerequisites
- Node.js (v18 or higher)
- MongoDB Atlas account or local MongoDB installation
- Git

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file with the following variables:
```env
MONGODB_URI=mongodb+srv://athsarab:athsarab@cluster0.saljkte.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
JWT_SECRET=hospital_management_jwt_secret_key_2025
JWT_EXPIRE=30d
PORT=5000
NODE_ENV=development
```

4. Start the development server:
```bash
npm run dev
```

The backend server will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend application will run on `http://localhost:5173`

## API Endpoints

### Authentication Routes (`/api/auth`)
- `POST /register` - User registration
- `POST /login` - User login
- `GET /me` - Get current user profile
- `PUT /profile` - Update user profile
- `DELETE /profile` - Delete user account

### Admin Routes (`/api/admin`)
- `GET /overview` - System statistics
- `GET /users` - Get all users (with filtering)
- `GET /users/:id` - Get user by ID
- `POST /users` - Create professional user
- `PUT /users/:id` - Update user
- `DELETE /users/:id` - Delete user

### User Routes (`/api/users`)
- `GET /profile` - Get user profile
- `GET /doctors` - Get all doctors

## Usage Instructions

### 1. Initial Setup
1. Start both backend and frontend servers
2. Navigate to `http://localhost:5173`
3. Register as a new user (default role: patient)

### 2. Creating Admin User
Since admin users can only be created manually:
1. Register a normal user first
2. Connect to your MongoDB database
3. Find the user in the `users` collection
4. Change the `role` field from `"user"` to `"admin"`
5. Log out and log back in as admin

### 3. Admin Functions
As an admin, you can:
- View system overview with user statistics
- Create professional users (doctors, pharmacists, lab managers, appointment managers)
- Manage existing users
- Monitor system activity

### 4. Professional User Login
Professional users created by admin can:
- Log in with their assigned credentials
- Access their role-specific dashboard
- Manage their profile information
- Access features relevant to their role

### 5. Patient Functions
Regular users (patients) can:
- Register and manage their profile
- Update personal information
- View their dashboard
- Access patient-specific features (when implemented)

## Project Structure

```
hospital-management-system/
├── backend/
│   ├── config/
│   │   └── database.js
│   ├── controllers/
│   │   ├── authController.js
│   │   └── adminController.js
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   └── User.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── admin.js
│   │   └── users.js
│   ├── .env
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   ├── common/
│   │   │   └── dashboard/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── tailwind.config.js
└── README.md
```

## Security Features

- **Password Hashing** - Passwords are hashed using bcryptjs
- **JWT Authentication** - Secure token-based authentication
- **Role-based Access Control** - Different access levels for different user types
- **Input Validation** - Server-side validation for all inputs
- **CORS Protection** - Cross-origin request protection
- **Environment Variables** - Sensitive data stored in environment variables

## Development Features

- **Hot Reload** - Both frontend and backend support hot reload
- **Error Handling** - Comprehensive error handling on both client and server
- **Responsive Design** - Mobile-friendly interface using Tailwind CSS
- **Code Organization** - Modular and scalable code structure

## Future Enhancements

- [ ] Appointment booking system
- [ ] Medical records management
- [ ] Prescription management
- [ ] Lab test ordering and results
- [ ] Pharmacy inventory management
- [ ] Real-time notifications
- [ ] File upload for medical documents
- [ ] Email notifications
- [ ] Advanced reporting and analytics
- [ ] Mobile application

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please contact the development team or create an issue in the repository.
