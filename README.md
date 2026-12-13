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

## Events API

All event endpoints require `Authorization: Bearer <token>`. Creating, updating, and deleting events is restricted to administrators.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/events` | Authenticated | List upcoming events |
| GET | `/api/events/search` | Authenticated | Search by text, category, date range, and price range |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event |

Event creation requires `eventCode`, `name`, `venue`, `category`, `date`, `ticketPrice`, and `seatsAvailable`. Event codes are stored in uppercase and must be unique. Supported categories are `concert`, `conference`, `sports`, `theatre`, and `other`.

Search query parameters:

- `q`: text matched against event name, venue, or category.
- `category`: exact category.
- `startDate` and `endDate`: inclusive date range.
- `minPrice` and `maxPrice`: inclusive ticket-price range.

## Ticket Booking API

All booking endpoints require a valid bearer token. A booking records the user, event, ticket count, ticket price at booking time, total price, booking timestamp, and status.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/events/:id/book` | Authenticated | Reserve tickets for an upcoming event |
| GET | `/api/bookings/me` | Authenticated | List the current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel a confirmed booking before the event starts |
| POST | `/api/events/:id/add-seats` | Admin | Increase an event's available seat count |

Booking request example:

```json
{ "tickets": 2 }
```

Seat addition request example:

```json
{ "seats": 50 }
```

The ticket and seat counts must be positive whole numbers. Booking uses a conditional atomic seat decrement to prevent concurrent requests from overselling an event. If booking persistence fails after reserving seats, the seat count is compensated. Cancellation checks booking ownership and event start time, then conditionally changes the booking from `confirmed` to `cancelled` before restoring the seats, preventing a repeated cancellation from restoring seats twice. The total price and ticket price are retained as a booking-time snapshot even if an event's price changes later.

## Environment variables

- `MONGO_URI`: MongoDB connection string.
- `JWT_SECRET`: unique secret with at least 32 characters.
- `JWT_EXPIRES_IN`: token lifetime (defaults to `1d`).
- `CLIENT_URL`: allowed frontend origin.
- `PORT`: API port (defaults to `5000`).


## Frontend setup

### Requirements
- Node.js 20 or later
- npm
- The backend API and MongoDB running (see Backend setup)

### Run the React application

1. Open a second terminal in the frontend directory:

   ```bash
   cd frontend
   ```

2. Install frontend dependencies:

   ```bash
   npm install
   ```

3. Create the frontend environment file:

   - macOS/Linux: `cp .env.example .env`
   - Windows PowerShell: `Copy-Item .env.example .env`

4. Set `VITE_API_URL=http://localhost:5000/api` (or your deployed backend API URL).

5. Start Vite:

   ```bash
   npm run dev
   ```

Open the local URL printed by Vite (normally `http://localhost:5173`).

### Frontend scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build |
| `npm test` | Run frontend unit tests |
| `npm run test:coverage` | Run frontend tests with coverage |

### Frontend functionality

- Register and sign in with JWT authentication.
- Browse upcoming events and search by event name, venue, or event code.
- Filter events by category and maximum ticket price.
- Choose ticket quantities; booking controls are disabled for sold-out or started events.
- Review personal bookings and cancel eligible confirmed bookings.
- Admin users can create, edit, and delete events, and add seats to existing events.


### Frontend context architecture

Shared API state is managed with React Context so page components can consume data through hooks without prop drilling:

```text
src/
├── contexts/
│   ├── AuthContext.jsx       # session, login, registration, logout
│   ├── EventContext.jsx      # event list and admin event operations
│   └── BookingContext.jsx    # booking list, create booking, cancellation
├── api/
│   └── client.js             # shared fetch client and query builder
└── App.jsx
```

The providers are composed in `src/main.jsx` in this order: `AuthProvider` → `EventProvider` → `BookingProvider`. The event and booking providers read the current access token from `AuthContext`.

Use the hooks inside components:

```jsx
import { useAuth } from "./contexts/AuthContext";
import { useEvents } from "./contexts/EventContext";
import { useBookings } from "./contexts/BookingContext";

function Example() {
  const { user, login, logout } = useAuth();
  const { events, fetchEvents } = useEvents();
  const { bookings, fetchBookings, bookTickets } = useBookings();

  // Call fetchEvents(filters), fetchBookings(), or bookTickets(eventId, tickets)
  // from effects or event handlers as appropriate.
  return null;
}
```

Each hook throws a clear error if used outside its matching provider. Keep API requests in the contexts or shared API client rather than duplicating fetch logic in page components.

## My AI Usage

- **Tool used:** ChatGPT.
- **How it was used:** ChatGPT assisted with the initial backend foundation, MongoDB connection setup, environment validation, authentication test cases and implementation, event API test cases and implementation, and ticket booking/cancellation test cases and implementation. Tests were committed before their corresponding feature implementations to preserve the requested TDD sequence.
- **Reflection:** AI assistance helped accelerate setup and explore implementation details. I am responsible for reviewing, testing, and understanding the code, including the security and business-rule decisions, before submission. I will update this section with my own observations as I continue the assessment.
