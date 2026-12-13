# Event Ticket Booking System

A MERN-based event ticket booking application built for the Incubyte TDD assessment.

## Backend setup

### Requirements

- Node.js 20 or later
- npm
- MongoDB Community Server running locally, or a MongoDB Atlas connection string

### Run the API locally

1. Open a terminal in the backend directory:

   ```bash
   cd backend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create your local environment file:

   - macOS/Linux: `cp .env.example .env`
   - Windows PowerShell: `Copy-Item .env.example .env`

4. Update `MONGO_URI` and replace `JWT_SECRET` with a unique random value of at least 32 characters.

5. Start the development server:

   ```bash
   npm run dev
   ```

The API starts on `http://localhost:5000` by default. It connects to MongoDB before accepting requests. Check the API and database status at:

```
GET http://localhost:5000/api/health
```

### Backend scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with Nodemon |
| `npm start` | Start the API |
| `npm test` | Run backend tests |
| `npm run test:coverage` | Run tests with coverage |

## Authentication API

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create a user account |
| POST | `/api/auth/login` | Public | Authenticate and receive a JWT |
| GET | `/api/auth/me` | Bearer token | Return the authenticated user's profile |

Registration accepts `name`, `email`, and `password`. New registrations always receive the `user` role; administrator accounts must be provisioned through a trusted administrative process. Passwords are hashed with bcrypt before being stored. Send the returned token on protected requests using `Authorization: Bearer <token>`.

### Environment variables

- `MONGO_URI`: MongoDB connection string.
- `JWT_SECRET`: unique secret with at least 32 characters.
- `JWT_EXPIRES_IN`: token lifetime (defaults to `1d`).
- `CLIENT_URL`: allowed frontend origin.
- `PORT`: API port (defaults to `5000`).

## My AI Usage

- **Tool used:** ChatGPT.
- **How it was used:** ChatGPT assisted with the initial backend foundation, MongoDB connection setup, environment validation, authentication test cases, and the registration/login implementation. The tests were committed before the authentication implementation to preserve the requested TDD sequence.
- **Reflection:** AI assistance helped accelerate setup and explore implementation details. I am responsible for reviewing, testing, and understanding the code, including the security decisions, before submission. I will update this section with my own observations as I continue the assessment.
