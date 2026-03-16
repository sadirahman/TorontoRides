# Toronto Riders Backend API

A RESTful API backend for the Toronto Riders car rental platform built with Node.js, Express, and MongoDB.

## Features

- **Authentication & Authorization**: JWT-based authentication with role-based access control
- **User Management**: Customer and business account types
- **Vehicle Management**: CRUD operations for vehicles with filtering and search
- **Booking System**: Complete booking lifecycle with availability checking
- **Data Validation**: Request validation using express-validator
- **Security**: Helmet.js for security headers, bcrypt for password hashing
- **Error Handling**: Comprehensive error handling middleware

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file from the example:
```bash
cp .env.example .env
```

4. Update the `.env` file with your configuration:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/torontoriders
JWT_SECRET=your_secure_random_secret_key
JWT_EXPIRE=30d
FRONTEND_URL=http://localhost:3000
```

5. Start MongoDB (if running locally):
```bash
# macOS with Homebrew
brew services start mongodb-community

# Linux
sudo systemctl start mongod

# Windows
net start MongoDB
```

6. Start the development server:
```bash
npm run dev
```

The API will be running at `http://localhost:5000`

## API Endpoints

### Authentication

#### Sign Up
```http
POST /api/auth/signup
Content-Type: application/json

{
  "fullname": "John Doe",
  "email": "john@example.com",
  "phone": "(416) 555-0123",
  "password": "password123",
  "accountType": "customer",
  "businessname": "Optional Business Name"
}
```

#### Sign In
```http
POST /api/auth/signin
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

### Users

#### Get Current User Profile
```http
GET /api/users/me
Authorization: Bearer <token>
```

#### Update Profile
```http
PUT /api/users/me
Authorization: Bearer <token>
Content-Type: application/json

{
  "fullname": "John Doe Updated",
  "phone": "(416) 555-9999"
}
```

### Vehicles

#### Get All Vehicles
```http
GET /api/vehicles?category=sedan&minPrice=40&maxPrice=100&available=true
```

Query Parameters:
- `category`: sedan, suv, luxury, electric, van, truck, sports
- `transmission`: automatic, manual
- `minPrice`: minimum price per day
- `maxPrice`: maximum price per day
- `available`: true/false
- `search`: search by name, make, or model
- `make`: filter by make

#### Get Single Vehicle
```http
GET /api/vehicles/:id
```

#### Create Vehicle (Business Only)
```http
POST /api/vehicles
Authorization: Bearer <token>
Content-Type: application/json

{
  "id": "tesla-model-3-2024",
  "name": "Tesla Model 3",
  "make": "Tesla",
  "model": "Model 3",
  "year": 2024,
  "category": "electric",
  "transmission": "automatic",
  "seats": 5,
  "pricePerDay": 89,
  "image": "images/tesla.jpg",
  "features": ["Autopilot", "Premium Audio", "Glass Roof"],
  "fuelType": "electric"
}
```

#### Update Vehicle (Business Owner Only)
```http
PUT /api/vehicles/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "pricePerDay": 95,
  "isAvailable": true
}
```

#### Delete Vehicle (Business Owner Only)
```http
DELETE /api/vehicles/:id
Authorization: Bearer <token>
```

#### Get My Vehicles (Business Only)
```http
GET /api/vehicles/business/my-vehicles
Authorization: Bearer <token>
```

### Bookings

#### Get All Bookings
```http
GET /api/bookings?status=confirmed
Authorization: Bearer <token>
```

Query Parameters:
- `status`: pending, confirmed, active, completed, cancelled

#### Get Single Booking
```http
GET /api/bookings/:id
Authorization: Bearer <token>
```

#### Create Booking
```http
POST /api/bookings
Authorization: Bearer <token>
Content-Type: application/json

{
  "vehicleId": "tesla-model-3-2024",
  "pickupDate": "2025-12-10",
  "pickupTime": "10:00",
  "pickupLocation": "downtown",
  "returnDate": "2025-12-15",
  "returnTime": "10:00",
  "returnLocation": "downtown",
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "(416) 555-0123",
  "licenseNumber": "D1234567",
  "addOns": {
    "gps": true,
    "insurance": true,
    "childSeat": false,
    "extraDriver": false
  },
  "pricing": {
    "subtotal": 445.00,
    "addOnsTotal": 100.00,
    "taxes": 70.85,
    "total": 615.85
  }
}
```

#### Update Booking Status
```http
PUT /api/bookings/:id/status
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "active"
}
```

#### Cancel Booking
```http
DELETE /api/bookings/:id
Authorization: Bearer <token>
```

#### Check Availability
```http
POST /api/bookings/check-availability
Content-Type: application/json

{
  "vehicleId": "tesla-model-3-2024",
  "pickupDate": "2025-12-10",
  "returnDate": "2025-12-15"
}
```

### Health Check
```http
GET /api/health
```

## Data Models

### User
- fullname (String, required)
- email (String, required, unique)
- phone (String, required)
- password (String, required, hashed)
- accountType (String, enum: ['customer', 'business'])
- businessname (String, required for business accounts)
- isActive (Boolean, default: true)
- createdAt (Date)
- lastLogin (Date)

### Vehicle
- id (String, required, unique)
- name (String, required)
- make (String, required)
- model (String, required)
- year (Number, required)
- category (String, enum)
- transmission (String, enum)
- seats (Number, required)
- pricePerDay (Number, required)
- image (String, required)
- features (Array of Strings)
- isAvailable (Boolean, default: true)
- businessOwner (ObjectId, ref: User)
- businessEmail (String)
- location (String)
- mileage (Number)
- fuelType (String, enum)

### Booking
- id (String, required, unique)
- user (ObjectId, ref: User, required)
- vehicle (ObjectId, ref: Vehicle, required)
- vehicleDetails (Object with vehicle info snapshot)
- pickupDate (Date, required)
- pickupTime (String, required)
- pickupLocation (String, required)
- returnDate (Date, required)
- returnTime (String, required)
- returnLocation (String, required)
- firstName (String, required)
- lastName (String, required)
- email (String, required)
- phone (String, required)
- licenseNumber (String, required)
- addOns (Object: gps, insurance, childSeat, extraDriver)
- pricing (Object: subtotal, addOnsTotal, taxes, total)
- status (String, enum)
- specialRequests (String)
- bookingDate (Date)

## Error Responses

All error responses follow this format:
```json
{
  "status": "error",
  "message": "Error message",
  "errors": []
}
```

## Security

- Passwords are hashed using bcrypt
- JWT tokens for authentication
- Helmet.js for security headers
- CORS configured for frontend origin
- Input validation on all endpoints
- Role-based access control

## Development

### Running Tests
```bash
npm test
```

### Environment Variables
- `PORT`: Server port (default: 5000)
- `NODE_ENV`: Environment (development/production)
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT signing
- `JWT_EXPIRE`: JWT expiration time
- `FRONTEND_URL`: Frontend URL for CORS

## Production Deployment

1. Set `NODE_ENV=production` in your environment
2. Use a secure `JWT_SECRET`
3. Configure MongoDB Atlas or your production database
4. Set up proper logging and monitoring
5. Use HTTPS in production
6. Configure rate limiting
7. Set up proper backup strategies

## License

MIT
