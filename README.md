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

4. Update `MONGO_URI` in `.env` if you use MongoDB Atlas or a non-default local database.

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

## My AI Usage

- **Tool used:** ChatGPT.
- **How it was used:** Assisted with the initial backend foundation, MongoDB connection setup, environment validation, and the API health-check test.
- **Reflection:** AI assistance accelerated the initial setup. The implementation and its behavior should still be reviewed and understood before submission. Update this reflection with your own experience as you continue the assessment.
