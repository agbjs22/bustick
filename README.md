# Bus Ticket Management System

A full-stack DBMS mini project for searching buses, reserving seats, managing bookings, tracking payments, and monitoring operations from an admin dashboard.

This project uses:

- `Node.js` + `Express` for the backend API and page delivery
- `MySQL` for persistent storage
- `HTML`, `CSS`, and vanilla `JavaScript` for the frontend

## Overview

The application is split into two user-facing areas:

- `Customer Dashboard` for searching routes, selecting seats, booking tickets, paying for bookings, cancelling tickets, and printing ticket details
- `Admin Dashboard` for logging in, viewing system totals, checking recent bookings, and adding new buses

The backend exposes REST-style endpoints and serves the frontend directly from the `backend/public` folder.

## Core Features

- Search buses by origin, destination, and travel date
- Real-time seat availability for each bus
- Multi-seat ticket booking with duplicate-seat conflict protection
- Automatic customer creation/update during booking
- Booking lookup by customer email
- Payment status tracking for each booking
- Booking cancellation with payment status adjustment
- Printable ticket view
- Admin login and dashboard summary
- Add new buses from the admin panel
- Health check endpoint for database connectivity

## Project Structure

```text
bustick/
|-- README.md
|-- backend/
|   |-- .env.example
|   |-- package.json
|   |-- server.js
|   `-- public/
|       |-- index.html
|       |-- customer.js
|       |-- admin.html
|       |-- admin.js
|       `-- styles.css
`-- database/
    `-- mysql_schema.sql
```

## Tech Stack

- Backend: `Node.js`, `Express`, `mysql2`, `dotenv`, `cors`
- Frontend: `HTML5`, `CSS3`, vanilla `JavaScript`
- Database: `MySQL`

## Database Design

The schema creates these main tables:

- `admins` for admin login data
- `customers` for passenger details
- `buses` for route and fare information
- `bookings` for reservation records
- `payments` for payment status and transaction references

The database is initialized by `database/mysql_schema.sql`.

## Available Pages

- Customer dashboard: `http://localhost:3000/`
- Admin dashboard: `http://localhost:3000/admin`

## API Summary

### General

- `GET /api/health` - check server and database connection
- `GET /api/dashboard` - fetch overall totals

### Admin

- `POST /api/admin/login` - authenticate admin
- `GET /api/admin/summary` - load admin totals, buses, and recent bookings
- `POST /api/admin/buses` - add a new bus

### Customer / Booking

- `GET /api/buses` - search available buses
- `GET /api/buses/:id/seats` - get seat map for a bus on a travel date
- `POST /api/bookings` - create a booking
- `GET /api/bookings` - list bookings, optionally filtered by email
- `GET /api/bookings/:id/ticket` - fetch printable ticket data
- `POST /api/bookings/:id/pay` - mark a booking as paid
- `PATCH /api/bookings/:id/cancel` - cancel a booking

## Setup Instructions

### 1. Clone or open the project

Make sure your working directory is:

```powershell
E:\DBMS\bustick
```

### 2. Create the MySQL database

Import the schema from `database/mysql_schema.sql`.

Example using MySQL:

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < database\mysql_schema.sql
```

This will:

- create the database `bustick_db`
- create all required tables
- insert one seeded admin account

### 3. Configure environment variables

Use `backend/.env.example` as the reference:

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=bustick_db
```

Update `backend/.env` so the values match your local MySQL setup.

### 4. Install backend dependencies

From `backend/`:

```powershell
npm install
```

### 5. Start the application

```powershell
cd backend
npm start
```

The server starts on:

```text
http://localhost:3000
```

The app is also configured to automatically open the site in your default browser when the server starts.

## Default Admin Credentials

The seeded admin account created by the SQL file is:

- Username: `admin1`
- Password: `123456`

## How the Booking Flow Works

1. The customer searches for buses by route and date.
2. The system returns matching buses with available seat counts.
3. The customer selects seats from the seat map.
4. The booking request creates or updates the customer record.
5. The system locks booking-related rows, checks for seat conflicts, and saves the booking.
6. A linked payment record is created with initial status `PENDING`.
7. The customer can later pay, print the ticket, or cancel the booking.

## Important Notes

- The backend reads database settings from environment variables and falls back to defaults if they are missing.
- Confirmed bookings reduce available seat count for the selected travel date only.
- When a booking is cancelled, payment status becomes `REFUND_PENDING` if it was already paid, otherwise it becomes `CANCELLED`.
- Ticket printing is handled in the browser through a popup print window.
- The current admin page UI is prefilled with `admin / admin123`, but the actual seeded database credentials from the schema are `admin1 / 123456`.

## Known Limitations

- Admin authentication is basic and does not use sessions, tokens, or password hashing.
- Payment handling is simulated rather than integrated with a real gateway.
- There is no role-based authorization protecting admin-only APIs beyond the login flow in the UI.
- The project includes `backend/node_modules`, which is usually not committed in production repositories.

## Suggested Improvements

- Hash admin passwords with `bcrypt`
- Add session or JWT-based authentication
- Protect admin routes on the server side
- Add form validation on both client and server
- Add edit/delete support for buses
- Add reports for refunds, revenue trends, and occupancy
- Add tests for the booking and payment flows

## Submission-Friendly Summary

This project demonstrates a practical DBMS-based web application with:

- relational database design
- CRUD-style operations
- transaction-safe booking logic
- admin and customer modules
- integration between frontend, backend, and MySQL

It is a strong fit for a college mini project, lab submission, or portfolio project focused on database-backed web development.
