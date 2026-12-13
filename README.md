# Event Ticket Booking System

A full-stack **MERN (MongoDB, Express.js, React, Node.js)** application for discovering events, booking tickets, and managing event inventory. This project was built for the Incubyte Event Ticket Booking System TDD assessment.

The application has two roles:

- **User:** register, sign in, browse and search upcoming events, book tickets, view bookings, and cancel eligible bookings.
- **Admin:** perform all user actions and create, update, delete events, and add seats to existing events.

## Table of contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Application architecture](#application-architecture)
- [Prerequisites](#prerequisites)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Business rules](#business-rules)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Project structure](#project-structure)
- [AI usage](#my-ai-usage)

## Features

### Authentication and access control
- User registration and login using JWT authentication.
- Password hashing with bcrypt.
- Protected API routes using bearer tokens.
- Role-based authorization for administrator operations.

### Event discovery and management
- Browse upcoming events.
- Search events by name, venue, category, or event code.
- Filter by category, date range, and ticket-price range.
- Admins can create, edit, and delete events.
- Admins can add seats to an existing event.

### Ticket booking
- Select the number of tickets before booking.
- Prevent booking when an event has started, is in the past, or has insufficient seats.
- View the signed-in user's booking history.
- Cancel an eligible booking before the event starts.
- Restore seats when a booking is successfully cancelled.

### User interface
- React single-page application.
- Responsive event discovery and booking experience.
- Shared authentication, event, and booking state managed with React Context.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, HTML5, CSS3, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| Testing | Jest, Supertest, Vitest, React Testing Library (where configured) |
| Development | npm, Git, GitHub |

## Application architecture

The frontend communicates with the Express REST API over HTTP. The API validates requests, enforces authentication and role permissions, and reads or writes persistent data in MongoDB.

```text
React frontend (Vite)
       |
       | HTTP / JSON + JWT bearer token
       v
Express REST API
       |
       +---- Authentication and authorization
       |
       +---- Event and booking controllers
       |
       v
MongoDB (Mongoose)
```

The frontend uses three React Context providers:

- `AuthContext`: current user session, login, registration, and logout.
- `EventContext`: event listing and administrator event operations.
- `BookingContext`: booking history, ticket booking, and cancellation.

Providers are composed in `frontend/src/main.jsx` in this order: `AuthProvider` → `EventProvider` → `BookingProvider`.

## Prerequisites

Install the following before starting:

- **Node.js 20.19 or later** and npm (required by the current Mongoose release).
- **MongoDB Community Server** running locally, or a MongoDB Atlas database.
- **Git** to clone the repository.

Check your installed versions:

```bash
node --version
npm --version
```

## Run locally

Run the backend and frontend in **two separate terminals**. Start MongoDB before starting the backend.

### 1. Clone the repository

```bash
git clone https://github.com/Anupamyadav7428/Event_ticket_booking.git
cd Event_ticket_booking
```

### 2. Configure and start the backend

```bash
cd backend
npm install
```

Create the local environment file.

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

Open `backend/.env` and configure the values. Use a private, randomly generated JWT secret of at least 32 characters. Do not commit your `.env` file or real credentials.

Example local configuration:

```dotenv
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/event_ticket_booking
JWT_SECRET=replace_with_a_random_secret_of_at_least_32_characters
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
```

Start the API:

```bash
npm run dev
```

The API listens on `http://localhost:5000` by default. Check the health endpoint:

```text
http://localhost:5000/api/health
```

The backend connects to MongoDB before accepting requests.

### 3. Configure and start the frontend

Open a **second terminal** from the repository root:

```bash
cd frontend
npm install
```

Create the frontend environment file.

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

Set the API base URL in `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open the local URL printed by Vite, normally **http://localhost:5173**.

### 4. Administrator access

Public registration creates a standard `user` account; users cannot grant themselves administrator privileges. Admin-only event management and seat-management actions require an account whose role has been provisioned as `admin` through a trusted administrative process. Do not expose an admin-creation endpoint or commit administrator credentials for assessment convenience.

> **Assessment setup note:** Before demonstrating the admin workflows, arrange for an administrator account to be provisioned in the local assessment database through a trusted process.

## Environment variables

### Backend: `backend/.env`

| Variable | Description | Example / default |
| --- | --- | --- |
| `PORT` | Express API port | `5000` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/event_ticket_booking` |
| `JWT_SECRET` | Secret used to sign JWTs; use a unique secret of 32+ characters | Set locally |
| `JWT_EXPIRES_IN` | JWT lifetime | `1d` |
| `CLIENT_URL` | Allowed frontend origin | `http://localhost:5173` |

### Frontend: `frontend/.env`

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Backend API base URL | `http://localhost:5000/api` |

Environment files contain local secrets and are not committed. The repository provides `.env.example` files as templates.

## API reference

All protected routes require this request header:

```http
Authorization: Bearer <JWT>
```

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Register a user |
| POST | `/api/auth/login` | Public | Sign in and receive a JWT |
| GET | `/api/auth/me` | Authenticated | Get the current user's profile |

Registration accepts `name`, `email`, and `password`. Newly registered accounts receive the standard user role.

### Events

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/events` | Authenticated | List upcoming events |
| GET | `/api/events/search` | Authenticated | Search and filter events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/add-seats` | Admin | Add seats to an event |

An event includes a unique event code, name, venue, category, date and time, ticket price, and available seat count. Supported categories are `concert`, `conference`, `sports`, `theatre`, and `other`.

Search endpoint query parameters:

| Parameter | Description |
| --- | --- |
| `q` | Text search across event name, venue, category, or event code |
| `category` | Exact event category |
| `startDate`, `endDate` | Inclusive date range |
| `minPrice`, `maxPrice` | Inclusive ticket-price range |

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/events/:id/book` | Authenticated | Book tickets for an event |
| GET | `/api/bookings/me` | Authenticated | List the current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking |

Book tickets by sending the requested quantity:

```json
{
  "tickets": 2
}
```

Add seats to an event with:

```json
{
  "seats": 50
}
```

## Business rules

- Event codes must be unique. Duplicate event codes are rejected.
- Ticket quantities must be whole numbers of at least one and cannot exceed available seats.
- Events that have already started cannot be booked.
- A successful booking stores the user, event, ticket quantity, ticket price at booking time, total price, booking timestamp, and booking status.
- Only the user who made a booking can cancel it.
- A booking can only be cancelled before its event starts and cannot be cancelled more than once.
- Cancelling a booking restores its tickets to the event's available seat count.
- Events with existing bookings cannot be deleted, preserving booking history and event references.
- Booking uses a conditional atomic seat decrement to help prevent concurrent requests from overselling an event.

## Testing

Backend and frontend test commands are provided below. Run them from their respective directories.

### Backend

```bash
cd backend
npm test
npm run test:coverage
```

### Frontend

```bash
cd frontend
npm test
npm run test:coverage
npm run build
```

The assessment asks for a test report showing actual test-suite results. Add the executed commands, pass/fail totals, coverage output, environment details, and any known limitations to **`TEST_REPORT.md`** after running the tests. Do not report tests as passing unless they have been run successfully.

## Screenshots

The assessment requires screenshots of the finished application. Add genuine screenshots captured from the running application to the `screenshots/` directory and embed them here. Suggested captures:

1. Login and registration screens.
2. Upcoming events dashboard with search and filters.
3. Event booking flow.
4. My Bookings page, including cancellation state.
5. Admin event management screen.

Example Markdown once the files have been added:

```md
![Events dashboard](screenshots/events-dashboard.png)
```

No placeholder image is presented as an actual application screenshot.

## Project structure

```text
Event_ticket_booking/
├── backend/
│   ├── src/
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── contexts/
│   │   └── ...
│   ├── .env.example
│   └── package.json
├── prompts/
├── screenshots/
└── README.md
```

## My AI Usage

### AI tools used

- **ChatGPT (OpenAI):** used during development and documentation of this assessment.

### How I used AI

I used ChatGPT as a development assistant to discuss the application structure and API design, work through backend implementation and validation, develop and review authentication, event, and booking logic, investigate errors, reason about test cases, and improve project documentation. I also used it to review requirements from the assessment and turn them into implementation and verification checklists.

AI suggestions were treated as a starting point rather than accepted blindly. I reviewed the proposed code and changes against the requirements and made implementation decisions as the project evolved. The repository's commit messages identify AI co-authorship on commits where AI assistance was used, in accordance with the assessment policy.

### Reflection

Using an AI assistant helped me move faster when exploring implementation options, understanding errors, and identifying edge cases—particularly around authentication, role-based access, booking validation, and seat availability. It also made it easier to organize the work into smaller tasks.

The responsibility for the submitted solution remains mine. I need to be able to explain the architecture, business rules, trade-offs, tests, and every submitted change during the assessment interview. I will verify the final implementation by running the test suites and manually checking the application rather than treating AI-generated suggestions as proof that something works.

### AI conversation history

The assessment requests the complete, unedited AI conversation history for every tool used on this project. Place the original exported or saved conversation files in `prompts/`. If a tool does not provide an export, save a complete copy of the conversation and identify the tool. Do not replace original histories with summaries. Redact credentials, personal information, and local file paths where necessary.
