const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const open = require('open').default;

dotenv.config();

const app = express();
const publicDir = path.join(__dirname, 'public');

app.use(cors());
app.use(express.json());
app.use(express.static(publicDir));

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bustick_db',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
});

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizePhone(phone) {
  return String(phone || '').replace(/\s+/g, '').trim();
}

function buildSeatLabels(totalSeats) {
  return Array.from({ length: totalSeats }, (_value, index) => `S${String(index + 1).padStart(2, '0')}`);
}

function mapBus(row, bookedSeatCount = 0) {
  const totalSeats = Number(row.total_seats);
  return {
    id: row.id,
    busNumber: row.bus_number,
    busName: row.bus_name,
    origin: row.origin,
    destination: row.destination,
    departureTime: row.departure_time,
    arrivalTime: row.arrival_time,
    travelDuration: row.travel_duration,
    busType: row.bus_type,
    price: Number(row.price),
    totalSeats,
    availableSeats: totalSeats - bookedSeatCount,
  };
}

function formatDateValue(value) {
  return String(value || '').slice(0, 10);
}

function paymentSummary(row) {
  return {
    paymentMethod: row.payment_method || 'UNPAID',
    paymentStatus: row.payment_status || 'PENDING',
    amount: Number(row.payment_amount || row.total_fare || 0),
    transactionRef: row.transaction_ref || null,
    paidAt: row.paid_at || null,
  };
}

function mapBooking(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    email: row.email,
    phone: row.phone,
    busId: row.bus_id,
    busName: row.bus_name,
    route: `${row.origin} to ${row.destination}`,
    travelDate: formatDateValue(row.travel_date),
    seatNumbers: String(row.seat_numbers || '')
      .split(',')
      .map((seat) => seat.trim())
      .filter(Boolean),
    totalFare: Number(row.total_fare),
    status: row.status,
    createdAt: row.created_at,
    payment: paymentSummary(row),
  };
}

function mapTicket(row) {
  return {
    bookingId: row.id,
    customerName: row.customer_name,
    email: row.email,
    phone: row.phone,
    busName: row.bus_name,
    busNumber: row.bus_number,
    busType: row.bus_type,
    route: `${row.origin} to ${row.destination}`,
    departureTime: row.departure_time,
    arrivalTime: row.arrival_time,
    travelDate: formatDateValue(row.travel_date),
    seatNumbers: String(row.seat_numbers || '')
      .split(',')
      .map((seat) => seat.trim())
      .filter(Boolean),
    totalFare: Number(row.total_fare),
    bookingStatus: row.status,
    payment: paymentSummary(row),
    issuedAt: row.created_at,
  };
}

async function getBookedSeats(busId, travelDate) {
  const [rows] = await pool.query(
    `SELECT seat_numbers
     FROM bookings
     WHERE bus_id = ? AND travel_date = ? AND status = 'CONFIRMED'`,
    [busId, travelDate],
  );

  return rows.flatMap((row) =>
    String(row.seat_numbers || '')
      .split(',')
      .map((seat) => seat.trim())
      .filter(Boolean),
  );
}

async function getDashboardTotals() {
  const [[busCountRow]] = await pool.query('SELECT COUNT(*) AS count FROM buses');
  const [[bookingCountRow]] = await pool.query(
    "SELECT COUNT(*) AS count FROM bookings WHERE status = 'CONFIRMED'",
  );
  const [[customerCountRow]] = await pool.query('SELECT COUNT(*) AS count FROM customers');
  const [[revenueRow]] = await pool.query(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE payment_status = 'PAID'",
  );

  return {
    buses: Number(busCountRow.count),
    activeBookings: Number(bookingCountRow.count),
    customers: Number(customerCountRow.count),
    revenue: Number(revenueRow.total),
  };
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch (error) {
    res.status(500).json({ ok: false, message: error.message });
  }
});

app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, username, display_name FROM admins WHERE username = ? AND password = ?',
      [String(username).trim(), String(password)],
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }

    res.json({
      admin: {
        id: rows[0].id,
        username: rows[0].username,
        displayName: rows[0].display_name,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/dashboard', async (_req, res) => {
  try {
    res.json({ totals: await getDashboardTotals() });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/admin/summary', async (_req, res) => {
  try {
    const totals = await getDashboardTotals();
    const [recentBookings] = await pool.query(
      `SELECT bk.id, bk.bus_id, bk.travel_date, bk.seat_numbers, bk.total_fare, bk.status, bk.created_at,
              c.customer_name, c.email, c.phone, b.bus_name, b.origin, b.destination,
              p.payment_method, p.payment_status, p.amount AS payment_amount, p.transaction_ref, p.paid_at
       FROM bookings bk
       INNER JOIN customers c ON c.id = bk.customer_id
       INNER JOIN buses b ON b.id = bk.bus_id
       LEFT JOIN payments p ON p.booking_id = bk.id
       ORDER BY bk.created_at DESC
       LIMIT 10`,
    );
    const [buses] = await pool.query('SELECT * FROM buses ORDER BY bus_name');

    res.json({
      totals,
      recentBookings: recentBookings.map(mapBooking),
      buses: buses.map((row) => mapBus(row, 0)),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/buses', async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const travelDate = req.query.travelDate || today;
  const from = String(req.query.from || '').trim().toLowerCase();
  const to = String(req.query.to || '').trim().toLowerCase();

  try {
    const [rows] = await pool.query(
      `SELECT b.*,
              COALESCE(SUM(
                CASE
                  WHEN bk.status = 'CONFIRMED' AND bk.travel_date = ? THEN
                    1 + LENGTH(bk.seat_numbers) - LENGTH(REPLACE(bk.seat_numbers, ',', ''))
                  ELSE 0
                END
              ), 0) AS booked_seat_count
       FROM buses b
       LEFT JOIN bookings bk ON bk.bus_id = b.id
       WHERE (? = '' OR LOWER(b.origin) LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR LOWER(b.destination) LIKE CONCAT('%', ?, '%'))
       GROUP BY b.id
       ORDER BY b.departure_time`,
      [travelDate, from, from, to, to],
    );

    res.json({ buses: rows.map((row) => mapBus(row, Number(row.booked_seat_count))) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/admin/buses', async (req, res) => {
  const { id, busNumber, busName, origin, destination, departureTime, arrivalTime, travelDuration, busType, totalSeats, price } = req.body;

  if (!id || !busNumber || !busName || !origin || !destination || !departureTime || !arrivalTime || !travelDuration || !busType || !totalSeats || !price) {
    return res.status(400).json({ message: 'All bus fields are required.' });
  }

  try {
    await pool.query(
      `INSERT INTO buses (
        id, bus_number, bus_name, origin, destination, departure_time, arrival_time, travel_duration, bus_type, total_seats, price
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(id).trim().toUpperCase(),
        String(busNumber).trim(),
        String(busName).trim(),
        String(origin).trim(),
        String(destination).trim(),
        String(departureTime).trim(),
        String(arrivalTime).trim(),
        String(travelDuration).trim(),
        String(busType).trim(),
        Number(totalSeats),
        Number(price),
      ],
    );

    res.status(201).json({ message: 'Bus added successfully.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/buses/:id/seats', async (req, res) => {
  const travelDate = req.query.travelDate;
  if (!travelDate) {
    return res.status(400).json({ message: 'Travel date is required.' });
  }

  try {
    const [[bus]] = await pool.query('SELECT * FROM buses WHERE id = ?', [req.params.id]);
    if (!bus) {
      return res.status(404).json({ message: 'Bus not found.' });
    }

    const bookedSeats = await getBookedSeats(req.params.id, travelDate);
    res.json({
      bus: mapBus(bus, bookedSeats.length),
      seats: buildSeatLabels(Number(bus.total_seats)).map((seatNumber) => ({
        seatNumber,
        isBooked: bookedSeats.includes(seatNumber),
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/bookings', async (req, res) => {
  const email = String(req.query.email || '').trim();

  try {
    const params = [];
    let whereClause = '';

    if (email) {
      whereClause = 'WHERE LOWER(c.email) = ?';
      params.push(normalizeEmail(email));
    }

    const [rows] = await pool.query(
      `SELECT bk.id, bk.bus_id, bk.travel_date, bk.seat_numbers, bk.total_fare, bk.status, bk.created_at,
              c.customer_name, c.email, c.phone, b.bus_name, b.origin, b.destination,
              p.payment_method, p.payment_status, p.amount AS payment_amount, p.transaction_ref, p.paid_at
       FROM bookings bk
       INNER JOIN customers c ON c.id = bk.customer_id
       INNER JOIN buses b ON b.id = bk.bus_id
       LEFT JOIN payments p ON p.booking_id = bk.id
       ${whereClause}
       ORDER BY bk.created_at DESC
       LIMIT 30`,
      params,
    );

    res.json({ bookings: rows.map(mapBooking) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/bookings/:id/ticket', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT bk.id, bk.bus_id, bk.travel_date, bk.seat_numbers, bk.total_fare, bk.status, bk.created_at,
              c.customer_name, c.email, c.phone,
              b.bus_name, b.bus_number, b.bus_type, b.origin, b.destination, b.departure_time, b.arrival_time,
              p.payment_method, p.payment_status, p.amount AS payment_amount, p.transaction_ref, p.paid_at
       FROM bookings bk
       INNER JOIN customers c ON c.id = bk.customer_id
       INNER JOIN buses b ON b.id = bk.bus_id
       LEFT JOIN payments p ON p.booking_id = bk.id
       WHERE bk.id = ?`,
      [req.params.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    res.json({ ticket: mapTicket(rows[0]) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/bookings', async (req, res) => {
  const { customerName, email, phone, busId, travelDate, seatNumbers } = req.body;

  if (!customerName || !email || !phone || !busId || !travelDate || !Array.isArray(seatNumbers) || seatNumbers.length === 0) {
    return res.status(400).json({ message: 'All booking fields are required.' });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }

  try {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [[bus]] = await connection.query('SELECT * FROM buses WHERE id = ? FOR UPDATE', [busId]);
      if (!bus) {
        await connection.rollback();
        return res.status(404).json({ message: 'Bus not found.' });
      }

      const availableSeatNumbers = buildSeatLabels(Number(bus.total_seats));
      const invalidSeats = seatNumbers.filter((seat) => !availableSeatNumbers.includes(seat));
      if (invalidSeats.length > 0) {
        await connection.rollback();
        return res.status(400).json({ message: `Invalid seats selected: ${invalidSeats.join(', ')}` });
      }

      const [existingCustomers] = await connection.query('SELECT * FROM customers WHERE email = ?', [normalizeEmail(email)]);

      let customerId;
      if (existingCustomers.length > 0) {
        customerId = existingCustomers[0].id;
        await connection.query(
          `UPDATE customers
           SET customer_name = ?, phone = ?
           WHERE id = ?`,
          [String(customerName).trim(), normalizePhone(phone), customerId],
        );
      } else {
        const [insertCustomer] = await connection.query(
          `INSERT INTO customers (customer_name, email, phone)
           VALUES (?, ?, ?)`,
          [String(customerName).trim(), normalizeEmail(email), normalizePhone(phone)],
        );
        customerId = insertCustomer.insertId;
      }

      const [bookedRows] = await connection.query(
        `SELECT seat_numbers
         FROM bookings
         WHERE bus_id = ? AND travel_date = ? AND status = 'CONFIRMED'
         FOR UPDATE`,
        [busId, travelDate],
      );

      const takenSeats = new Set(
        bookedRows.flatMap((row) =>
          String(row.seat_numbers || '')
            .split(',')
            .map((seat) => seat.trim())
            .filter(Boolean),
        ),
      );

      const conflictingSeats = seatNumbers.filter((seat) => takenSeats.has(seat));
      if (conflictingSeats.length > 0) {
        await connection.rollback();
        return res.status(409).json({ message: `Seats already booked: ${conflictingSeats.join(', ')}` });
      }

      const bookingId = `BTK${Date.now()}`;
      const totalFare = Number(bus.price) * seatNumbers.length;

      await connection.query(
        `INSERT INTO bookings (
          id, customer_id, bus_id, travel_date, seat_numbers, total_fare, status
         ) VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED')`,
        [bookingId, customerId, busId, travelDate, seatNumbers.join(','), totalFare],
      );

      await connection.query(
        `INSERT INTO payments (
          booking_id, payment_method, payment_status, amount, transaction_ref
         ) VALUES (?, 'UNPAID', 'PENDING', ?, ?)`,
        [bookingId, totalFare, `TXN${Date.now()}`],
      );

      await connection.commit();

      res.status(201).json({
        message: 'Booking confirmed successfully.',
        booking: {
          id: bookingId,
          customerName: String(customerName).trim(),
          email: normalizeEmail(email),
          phone: normalizePhone(phone),
          busId,
          busName: bus.bus_name,
          travelDate,
          seatNumbers,
          totalFare,
          status: 'CONFIRMED',
          payment: {
            paymentMethod: 'UNPAID',
            paymentStatus: 'PENDING',
            amount: totalFare,
          },
        },
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/bookings/:id/pay', async (req, res) => {
  const { paymentMethod } = req.body;
  if (!paymentMethod) {
    return res.status(400).json({ message: 'Payment method is required.' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT bk.id, bk.total_fare, p.payment_status
       FROM bookings bk
       LEFT JOIN payments p ON p.booking_id = bk.id
       WHERE bk.id = ?`,
      [req.params.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    if (rows[0].payment_status === 'PAID') {
      return res.status(409).json({ message: 'Payment is already completed.' });
    }

    const transactionRef = `TXN${Date.now()}`;
    await pool.query(
      `UPDATE payments
       SET payment_method = ?, payment_status = 'PAID', transaction_ref = ?, paid_at = CURRENT_TIMESTAMP
       WHERE booking_id = ?`,
      [String(paymentMethod).trim().toUpperCase(), transactionRef, req.params.id],
    );

    res.json({
      message: 'Payment completed successfully.',
      payment: {
        bookingId: req.params.id,
        paymentMethod: String(paymentMethod).trim().toUpperCase(),
        paymentStatus: 'PAID',
        transactionRef,
        amount: Number(rows[0].total_fare),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.patch('/api/bookings/:id/cancel', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required to cancel a booking.' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT bk.id, bk.status
       FROM bookings bk
       INNER JOIN customers c ON c.id = bk.customer_id
       WHERE bk.id = ? AND c.email = ?`,
      [req.params.id, normalizeEmail(email)],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found for this email.' });
    }

    if (rows[0].status === 'CANCELLED') {
      return res.status(409).json({ message: 'Booking is already cancelled.' });
    }

    await pool.query("UPDATE bookings SET status = 'CANCELLED' WHERE id = ?", [req.params.id]);
    await pool.query(
      "UPDATE payments SET payment_status = CASE WHEN payment_status = 'PAID' THEN 'REFUND_PENDING' ELSE 'CANCELLED' END WHERE booking_id = ?",
      [req.params.id],
    );

    res.json({ message: 'Booking cancelled successfully.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.get('/admin', (_req, res) => {
  res.sendFile(path.join(publicDir, 'admin.html'));
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

const port = Number(process.env.PORT || 3000);
app.listen(port, async () => {
  console.log(`Bus ticket app running on http://localhost:${port}`);
  await open(`http://localhost:${port}`);
});

