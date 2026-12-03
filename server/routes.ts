import { Router, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { getDb } from './db';
import {
  aircraftSchema,
  airlineSchema,
  airportSchema,
  baggageSchema,
  baggageStatusPatchSchema,
  boardingPatchSchema,
  boardingSchema,
  bookingSchema,
  bookingStatusPatchSchema,
  canMarkBoarded,
  checkInSchema,
  checkInStatusPatchSchema,
  computePaymentStats,
  crewSchema,
  flightCrewSchema,
  flightSchema,
  flightStatusPatchSchema,
  gateSchema,
  isForeignKeyConstraintError,
  isUniqueConstraintError,
  parsePositiveIntId,
  passengerSchema,
  paymentSchema,
  paymentStatusPatchSchema,
  terminalSchema,
  ticketSchema,
  ticketStatusPatchSchema,
} from './rules';

export const apiRouter = Router();

function sendSuccess(res: Response, data: unknown, status = 200, meta?: Record<string, unknown>) {
  return res.status(status).json(meta ? { success: true, data, meta } : { success: true, data });
}

function sendError(res: Response, status: number, message: string, details?: unknown) {
  return res.status(status).json({
    success: false,
    error: details ? { message, details } : { message },
  });
}

function validateBody<T>(schema: ZodSchema<T>, body: unknown, res: Response): T | null {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    sendError(
      res,
      400,
      firstIssue ? `${firstIssue.path.join('.') || 'Input'}: ${firstIssue.message}` : 'Validation failed',
      parsed.error.issues,
    );
    return null;
  }
  return parsed.data;
}

function handleDbError(res: Response, err: unknown, entityName: string) {
  if (isForeignKeyConstraintError(err)) {
    return sendError(
      res,
      409,
      `Operation blocked by foreign key constraint: ${entityName} is referenced by or references an invalid record.`,
    );
  }
  if (isUniqueConstraintError(err)) {
    return sendError(res, 409, `A ${entityName.toLowerCase()} with that unique code or reference already exists.`);
  }
  console.error(`[API Error - ${entityName}]`, err);
  return sendError(res, 500, `Unable to process ${entityName.toLowerCase()} request.`);
}

function getPagination(req: Request) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function parseIdParam(req: Request, res: Response): number | null {
  const id = parsePositiveIntId(String(req.params.id ?? ''));
  if (!id) {
    sendError(res, 400, 'Invalid numeric identifier.');
    return null;
  }
  return id;
}

// Health check
apiRouter.get('/health', (_req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) AS tablesCount FROM sqlite_master WHERE type = ?').get('table') as {
    tablesCount: number;
  };
  sendSuccess(res, { status: 'ok', tables: row.tablesCount, engine: 'sqlite-compat' });
});

// ============================================================================
// DASHBOARD
// ============================================================================
apiRouter.get('/dashboard', (_req, res) => {
  try {
    const db = getDb();

    const totalFlights = (db.prepare('SELECT COUNT(*) AS count FROM FlightTable').get() as { count: number }).count;
    const totalPassengers = (db.prepare('SELECT COUNT(*) AS count FROM PassengerTable').get() as { count: number })
      .count;
    const confirmedBookings = (
      db.prepare("SELECT COUNT(*) AS count FROM Booking WHERE booking_status = 'Confirmed'").get() as {
        count: number;
      }
    ).count;
    const totalPaymentAmount = (
      db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM Payment WHERE payment_status = 'Paid'").get() as {
        total: number;
      }
    ).total;
    const scheduledFlights = (
      db.prepare("SELECT COUNT(*) AS count FROM FlightTable WHERE flight_status = 'Scheduled'").get() as {
        count: number;
      }
    ).count;
    const delayedFlights = (
      db.prepare("SELECT COUNT(*) AS count FROM FlightTable WHERE flight_status = 'Delayed'").get() as {
        count: number;
      }
    ).count;
    const cancelledFlights = (
      db.prepare("SELECT COUNT(*) AS count FROM FlightTable WHERE flight_status = 'Cancelled'").get() as {
        count: number;
      }
    ).count;

    const statusBreakdown = db
      .prepare(
        `SELECT flight_status AS status, COUNT(*) AS count
         FROM FlightTable
         GROUP BY flight_status
         ORDER BY count DESC`,
      )
      .all();

    const recentBookings = db
      .prepare(
        `SELECT
           b.booking_id,
           b.booking_reference,
           b.booking_date,
           b.booking_status,
           p.first_name || ' ' || p.last_name AS passenger_name,
           f.flight_number
         FROM Booking b
         INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
         INNER JOIN FlightTable f ON b.flight_id = f.flight_id
         ORDER BY b.booking_date DESC, b.booking_id DESC
         LIMIT 6`,
      )
      .all();

    const upcomingFlights = db
      .prepare(
        `SELECT
           f.flight_id,
           f.flight_number,
           f.flight_date,
           f.departure_time,
           f.arrival_time,
           f.flight_status,
           al.airline_name,
           dep.airport_code AS departure_code,
           dep.city AS departure_city,
           dest.airport_code AS destination_code,
           dest.city AS destination_city,
           g.gate_number
         FROM FlightTable f
         INNER JOIN Airline al ON f.airline_id = al.airline_id
         INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
         INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
         INNER JOIN Gate g ON f.gate_id = g.gate_id
         ORDER BY f.flight_date ASC, f.departure_time ASC
         LIMIT 6`,
      )
      .all();

    sendSuccess(res, {
      metrics: {
        totalFlights,
        totalPassengers,
        confirmedBookings,
        totalPaymentAmount,
        scheduledFlights,
        delayedFlights,
        cancelledFlights,
      },
      statusBreakdown,
      recentBookings,
      upcomingFlights,
    });
  } catch (err) {
    handleDbError(res, err, 'Dashboard');
  }
});

// ============================================================================
// AIRPORTS
// ============================================================================
apiRouter.get('/airports', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const { page, limit, offset } = getPagination(req);

    const where = search ? 'WHERE airport_code LIKE ? OR airport_name LIKE ? OR city LIKE ? OR country LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : [];

    const total = (db.prepare(`SELECT COUNT(*) AS count FROM Airport ${where}`).get(...params) as { count: number })
      .count;
    const rows = db
      .prepare(`SELECT * FROM Airport ${where} ORDER BY airport_code ASC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Airport');
  }
});

apiRouter.post('/airports', (req, res) => {
  const data = validateBody(airportSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare('INSERT INTO Airport (airport_code, airport_name, city, country) VALUES (?, ?, ?, ?)')
      .run(data.airport_code, data.airport_name, data.city, data.country);
    const created = db.prepare('SELECT * FROM Airport WHERE airport_id = ?').get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Airport');
  }
});

apiRouter.put('/airports/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(airportSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare('UPDATE Airport SET airport_code = ?, airport_name = ?, city = ?, country = ? WHERE airport_id = ?')
      .run(data.airport_code, data.airport_name, data.city, data.country, id);
    if (result.changes === 0) return sendError(res, 404, 'Airport not found.');
    const updated = db.prepare('SELECT * FROM Airport WHERE airport_id = ?').get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Airport');
  }
});

apiRouter.delete('/airports/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Airport WHERE airport_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Airport not found.');
    sendSuccess(res, { deleted: true, airport_id: id });
  } catch (err) {
    handleDbError(res, err, 'Airport');
  }
});

// ============================================================================
// AIRLINES
// ============================================================================
apiRouter.get('/airlines', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const { page, limit, offset } = getPagination(req);
    const where = search ? 'WHERE airline_code LIKE ? OR airline_name LIKE ? OR country LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const total = (db.prepare(`SELECT COUNT(*) AS count FROM Airline ${where}`).get(...params) as { count: number })
      .count;
    const rows = db
      .prepare(`SELECT * FROM Airline ${where} ORDER BY airline_name ASC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Airline');
  }
});

apiRouter.post('/airlines', (req, res) => {
  const data = validateBody(airlineSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare('INSERT INTO Airline (airline_code, airline_name, country, contact_email) VALUES (?, ?, ?, ?)')
      .run(data.airline_code, data.airline_name, data.country, data.contact_email);
    const created = db.prepare('SELECT * FROM Airline WHERE airline_id = ?').get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Airline');
  }
});

apiRouter.put('/airlines/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(airlineSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Airline SET airline_code = ?, airline_name = ?, country = ?, contact_email = ? WHERE airline_id = ?',
      )
      .run(data.airline_code, data.airline_name, data.country, data.contact_email, id);
    if (result.changes === 0) return sendError(res, 404, 'Airline not found.');
    const updated = db.prepare('SELECT * FROM Airline WHERE airline_id = ?').get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Airline');
  }
});

apiRouter.delete('/airlines/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Airline WHERE airline_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Airline not found.');
    sendSuccess(res, { deleted: true, airline_id: id });
  } catch (err) {
    handleDbError(res, err, 'Airline');
  }
});

// ============================================================================
// AIRCRAFT
// ============================================================================
apiRouter.get('/aircraft', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const { page, limit, offset } = getPagination(req);
    const where = search ? 'WHERE ac.registration_no LIKE ? OR ac.model LIKE ? OR al.airline_name LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM Aircraft ac INNER JOIN Airline al ON ac.airline_id = al.airline_id ${where}`,
        )
        .get(...params) as { count: number }
    ).count;
    const rows = db
      .prepare(
        `SELECT ac.*, al.airline_name, al.airline_code
         FROM Aircraft ac
         INNER JOIN Airline al ON ac.airline_id = al.airline_id
         ${where}
         ORDER BY ac.aircraft_id DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Aircraft');
  }
});

apiRouter.post('/aircraft', (req, res) => {
  const data = validateBody(aircraftSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO Aircraft (airline_id, registration_no, model, manufacturer, capacity, aircraft_status) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(data.airline_id, data.registration_no, data.model, data.manufacturer, data.capacity, data.aircraft_status);
    const created = db
      .prepare(
        'SELECT ac.*, al.airline_name, al.airline_code FROM Aircraft ac INNER JOIN Airline al ON ac.airline_id = al.airline_id WHERE ac.aircraft_id = ?',
      )
      .get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Aircraft');
  }
});

apiRouter.put('/aircraft/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(aircraftSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Aircraft SET airline_id = ?, registration_no = ?, model = ?, manufacturer = ?, capacity = ?, aircraft_status = ? WHERE aircraft_id = ?',
      )
      .run(data.airline_id, data.registration_no, data.model, data.manufacturer, data.capacity, data.aircraft_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Aircraft not found.');
    const updated = db
      .prepare(
        'SELECT ac.*, al.airline_name, al.airline_code FROM Aircraft ac INNER JOIN Airline al ON ac.airline_id = al.airline_id WHERE ac.aircraft_id = ?',
      )
      .get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Aircraft');
  }
});

apiRouter.delete('/aircraft/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Aircraft WHERE aircraft_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Aircraft not found.');
    sendSuccess(res, { deleted: true, aircraft_id: id });
  } catch (err) {
    handleDbError(res, err, 'Aircraft');
  }
});

// ============================================================================
// TERMINALS
// ============================================================================
apiRouter.get('/terminals', (req, res) => {
  try {
    const db = getDb();
    const { page, limit, offset } = getPagination(req);
    const total = (db.prepare('SELECT COUNT(*) AS count FROM Terminal').get() as { count: number }).count;
    const rows = db
      .prepare(
        `SELECT t.*, a.airport_code, a.airport_name, a.city
         FROM Terminal t
         INNER JOIN Airport a ON t.airport_id = a.airport_id
         ORDER BY a.airport_code ASC, t.terminal_name ASC
         LIMIT ? OFFSET ?`,
      )
      .all(limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Terminal');
  }
});

apiRouter.post('/terminals', (req, res) => {
  const data = validateBody(terminalSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare('INSERT INTO Terminal (airport_id, terminal_name, terminal_type) VALUES (?, ?, ?)')
      .run(data.airport_id, data.terminal_name, data.terminal_type);
    const created = db
      .prepare(
        'SELECT t.*, a.airport_code, a.airport_name, a.city FROM Terminal t INNER JOIN Airport a ON t.airport_id = a.airport_id WHERE t.terminal_id = ?',
      )
      .get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Terminal');
  }
});

apiRouter.put('/terminals/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(terminalSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare('UPDATE Terminal SET airport_id = ?, terminal_name = ?, terminal_type = ? WHERE terminal_id = ?')
      .run(data.airport_id, data.terminal_name, data.terminal_type, id);
    if (result.changes === 0) return sendError(res, 404, 'Terminal not found.');
    const updated = db
      .prepare(
        'SELECT t.*, a.airport_code, a.airport_name, a.city FROM Terminal t INNER JOIN Airport a ON t.airport_id = a.airport_id WHERE t.terminal_id = ?',
      )
      .get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Terminal');
  }
});

apiRouter.delete('/terminals/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Terminal WHERE terminal_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Terminal not found.');
    sendSuccess(res, { deleted: true, terminal_id: id });
  } catch (err) {
    handleDbError(res, err, 'Terminal');
  }
});

// ============================================================================
// GATES
// ============================================================================
apiRouter.get('/gates', (req, res) => {
  try {
    const db = getDb();
    const { page, limit, offset } = getPagination(req);
    const total = (db.prepare('SELECT COUNT(*) AS count FROM Gate').get() as { count: number }).count;
    const rows = db
      .prepare(
        `SELECT g.*, t.terminal_name, a.airport_code, a.airport_name
         FROM Gate g
         INNER JOIN Terminal t ON g.terminal_id = t.terminal_id
         INNER JOIN Airport a ON t.airport_id = a.airport_id
         ORDER BY a.airport_code ASC, t.terminal_name ASC, g.gate_number ASC
         LIMIT ? OFFSET ?`,
      )
      .all(limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Gate');
  }
});

apiRouter.post('/gates', (req, res) => {
  const data = validateBody(gateSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare('INSERT INTO Gate (terminal_id, gate_number, gate_status) VALUES (?, ?, ?)')
      .run(data.terminal_id, data.gate_number, data.gate_status);
    const created = db
      .prepare(
        `SELECT g.*, t.terminal_name, a.airport_code, a.airport_name
         FROM Gate g
         INNER JOIN Terminal t ON g.terminal_id = t.terminal_id
         INNER JOIN Airport a ON t.airport_id = a.airport_id
         WHERE g.gate_id = ?`,
      )
      .get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Gate');
  }
});

apiRouter.put('/gates/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(gateSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare('UPDATE Gate SET terminal_id = ?, gate_number = ?, gate_status = ? WHERE gate_id = ?')
      .run(data.terminal_id, data.gate_number, data.gate_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Gate not found.');
    const updated = db
      .prepare(
        `SELECT g.*, t.terminal_name, a.airport_code, a.airport_name
         FROM Gate g
         INNER JOIN Terminal t ON g.terminal_id = t.terminal_id
         INNER JOIN Airport a ON t.airport_id = a.airport_id
         WHERE g.gate_id = ?`,
      )
      .get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Gate');
  }
});

apiRouter.delete('/gates/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Gate WHERE gate_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Gate not found.');
    sendSuccess(res, { deleted: true, gate_id: id });
  } catch (err) {
    handleDbError(res, err, 'Gate');
  }
});

// ============================================================================
// FLIGHTS (FlightTable)
// ============================================================================
const FLIGHT_BASE_SELECT = `
  SELECT
    f.*,
    al.airline_code,
    al.airline_name,
    ac.registration_no,
    ac.model AS aircraft_model,
    dep.airport_code AS departure_code,
    dep.airport_name AS departure_airport_name,
    dep.city AS departure_city,
    dest.airport_code AS destination_code,
    dest.airport_name AS destination_airport_name,
    dest.city AS destination_city,
    g.gate_number,
    t.terminal_name
  FROM FlightTable f
  INNER JOIN Airline al ON f.airline_id = al.airline_id
  INNER JOIN Aircraft ac ON f.aircraft_id = ac.aircraft_id
  INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
  INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
  INNER JOIN Gate g ON f.gate_id = g.gate_id
  INNER JOIN Terminal t ON g.terminal_id = t.terminal_id
`;

apiRouter.get('/flights', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const airlineId = String(req.query.airline_id ?? '').trim();
    const { page, limit, offset } = getPagination(req);

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (search) {
      conditions.push('(f.flight_number LIKE ? OR dep.airport_code LIKE ? OR dest.airport_code LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      conditions.push('f.flight_status = ?');
      params.push(status);
    }
    if (airlineId && /^\d+$/.test(airlineId)) {
      conditions.push('f.airline_id = ?');
      params.push(Number(airlineId));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM FlightTable f
           INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
           INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
           ${whereClause}`,
        )
        .get(...params) as { count: number }
    ).count;

    const rows = db
      .prepare(`${FLIGHT_BASE_SELECT} ${whereClause} ORDER BY f.flight_date ASC, f.departure_time ASC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Flight');
  }
});

apiRouter.get('/flights/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const flight = db.prepare(`${FLIGHT_BASE_SELECT} WHERE f.flight_id = ?`).get(id);
    if (!flight) return sendError(res, 404, 'Flight not found.');

    const passengers = db
      .prepare('SELECT * FROM PassengerTable WHERE flight_id = ? ORDER BY seat_number ASC')
      .all(id);
    const crew = db
      .prepare(
        `SELECT fc.*, c.first_name, c.last_name, c.crew_role, c.license_number
         FROM FlightCrew fc
         INNER JOIN Crew c ON fc.crew_id = c.crew_id
         WHERE fc.flight_id = ?`,
      )
      .all(id);

    sendSuccess(res, { ...(flight as Record<string, unknown>), passengers, crew });
  } catch (err) {
    handleDbError(res, err, 'Flight');
  }
});

apiRouter.post('/flights', (req, res) => {
  const data = validateBody(flightSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO FlightTable
         (flight_number, airline_id, aircraft_id, departure_airport_id, destination_airport_id, gate_id, flight_date, departure_time, arrival_time, flight_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.flight_number,
        data.airline_id,
        data.aircraft_id,
        data.departure_airport_id,
        data.destination_airport_id,
        data.gate_id,
        data.flight_date,
        data.departure_time,
        data.arrival_time,
        data.flight_status,
      );
    const created = db.prepare(`${FLIGHT_BASE_SELECT} WHERE f.flight_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Flight');
  }
});

apiRouter.put('/flights/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(flightSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        `UPDATE FlightTable SET
          flight_number = ?,
          airline_id = ?,
          aircraft_id = ?,
          departure_airport_id = ?,
          destination_airport_id = ?,
          gate_id = ?,
          flight_date = ?,
          departure_time = ?,
          arrival_time = ?,
          flight_status = ?
         WHERE flight_id = ?`,
      )
      .run(
        data.flight_number,
        data.airline_id,
        data.aircraft_id,
        data.departure_airport_id,
        data.destination_airport_id,
        data.gate_id,
        data.flight_date,
        data.departure_time,
        data.arrival_time,
        data.flight_status,
        id,
      );
    if (result.changes === 0) return sendError(res, 404, 'Flight not found.');
    const updated = db.prepare(`${FLIGHT_BASE_SELECT} WHERE f.flight_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Flight');
  }
});

apiRouter.patch('/flights/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(flightStatusPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare('UPDATE FlightTable SET flight_status = ? WHERE flight_id = ?')
      .run(data.flight_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Flight not found.');
    const updated = db.prepare(`${FLIGHT_BASE_SELECT} WHERE f.flight_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Flight');
  }
});

apiRouter.delete('/flights/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM FlightTable WHERE flight_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Flight not found.');
    sendSuccess(res, { deleted: true, flight_id: id });
  } catch (err) {
    handleDbError(res, err, 'Flight');
  }
});

// ============================================================================
// PASSENGERS (PassengerTable)
// ============================================================================
const PASSENGER_SELECT = `
  SELECT
    p.*,
    f.flight_number,
    f.flight_date,
    f.departure_time,
    f.flight_status,
    dep.airport_code AS departure_code,
    dest.airport_code AS destination_code
  FROM PassengerTable p
  INNER JOIN FlightTable f ON p.flight_id = f.flight_id
  INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
  INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
`;

apiRouter.get('/passengers', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const flightId = String(req.query.flight_id ?? '').trim();
    const { page, limit, offset } = getPagination(req);

    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (search) {
      conditions.push("(p.first_name || ' ' || p.last_name LIKE ? OR p.passport_no LIKE ? OR p.seat_number LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (flightId && /^\d+$/.test(flightId)) {
      conditions.push('p.flight_id = ?');
      params.push(Number(flightId));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (
      db.prepare(`SELECT COUNT(*) AS count FROM PassengerTable p ${whereClause}`).get(...params) as { count: number }
    ).count;
    const rows = db
      .prepare(`${PASSENGER_SELECT} ${whereClause} ORDER BY p.passenger_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Passenger');
  }
});

apiRouter.post('/passengers', (req, res) => {
  const data = validateBody(passengerSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO PassengerTable (first_name, last_name, contact_number, email, passport_no, flight_id, seat_number)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.first_name,
        data.last_name,
        data.contact_number,
        data.email,
        data.passport_no,
        data.flight_id,
        data.seat_number,
      );
    const created = db.prepare(`${PASSENGER_SELECT} WHERE p.passenger_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Passenger');
  }
});

apiRouter.put('/passengers/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(passengerSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        `UPDATE PassengerTable SET
          first_name = ?, last_name = ?, contact_number = ?, email = ?, passport_no = ?, flight_id = ?, seat_number = ?
         WHERE passenger_id = ?`,
      )
      .run(
        data.first_name,
        data.last_name,
        data.contact_number,
        data.email,
        data.passport_no,
        data.flight_id,
        data.seat_number,
        id,
      );
    if (result.changes === 0) return sendError(res, 404, 'Passenger not found.');
    const updated = db.prepare(`${PASSENGER_SELECT} WHERE p.passenger_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Passenger');
  }
});

apiRouter.delete('/passengers/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM PassengerTable WHERE passenger_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Passenger not found.');
    sendSuccess(res, { deleted: true, passenger_id: id });
  } catch (err) {
    handleDbError(res, err, 'Passenger');
  }
});

// ============================================================================
// BOOKINGS
// ============================================================================
const BOOKING_SELECT = `
  SELECT
    b.*,
    p.first_name,
    p.last_name,
    p.first_name || ' ' || p.last_name AS passenger_name,
    p.seat_number,
    f.flight_number,
    f.flight_date,
    f.departure_time,
    dep.airport_code AS departure_code,
    dest.airport_code AS destination_code
  FROM Booking b
  INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
  INNER JOIN FlightTable f ON b.flight_id = f.flight_id
  INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
  INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
`;

apiRouter.get('/bookings', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const { page, limit, offset } = getPagination(req);

    const conditions: string[] = [];
    const params: string[] = [];
    if (search) {
      conditions.push("(b.booking_reference LIKE ? OR p.first_name || ' ' || p.last_name LIKE ? OR f.flight_number LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      conditions.push('b.booking_status = ?');
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM Booking b
           INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
           INNER JOIN FlightTable f ON b.flight_id = f.flight_id
           ${whereClause}`,
        )
        .get(...params) as { count: number }
    ).count;

    const rows = db
      .prepare(`${BOOKING_SELECT} ${whereClause} ORDER BY b.booking_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Booking');
  }
});

apiRouter.get('/bookings/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const booking = db.prepare(`${BOOKING_SELECT} WHERE b.booking_id = ?`).get(id);
    if (!booking) return sendError(res, 404, 'Booking not found.');

    const tickets = db.prepare('SELECT * FROM Ticket WHERE booking_id = ? ORDER BY ticket_id DESC').all(id);
    const payments = db.prepare('SELECT * FROM Payment WHERE booking_id = ? ORDER BY payment_id DESC').all(id);

    sendSuccess(res, { ...(booking as Record<string, unknown>), tickets, payments });
  } catch (err) {
    handleDbError(res, err, 'Booking');
  }
});

apiRouter.post('/bookings', (req, res) => {
  const data = validateBody(bookingSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO Booking (passenger_id, flight_id, booking_reference, booking_date, booking_status) VALUES (?, ?, ?, ?, ?)',
      )
      .run(data.passenger_id, data.flight_id, data.booking_reference, data.booking_date, data.booking_status);
    const created = db.prepare(`${BOOKING_SELECT} WHERE b.booking_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Booking');
  }
});

apiRouter.put('/bookings/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(bookingSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Booking SET passenger_id = ?, flight_id = ?, booking_reference = ?, booking_date = ?, booking_status = ? WHERE booking_id = ?',
      )
      .run(data.passenger_id, data.flight_id, data.booking_reference, data.booking_date, data.booking_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Booking not found.');
    const updated = db.prepare(`${BOOKING_SELECT} WHERE b.booking_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Booking');
  }
});

apiRouter.patch('/bookings/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(bookingStatusPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare('UPDATE Booking SET booking_status = ? WHERE booking_id = ?')
      .run(data.booking_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Booking not found.');
    const updated = db.prepare(`${BOOKING_SELECT} WHERE b.booking_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Booking');
  }
});

apiRouter.delete('/bookings/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Booking WHERE booking_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Booking not found.');
    sendSuccess(res, { deleted: true, booking_id: id });
  } catch (err) {
    handleDbError(res, err, 'Booking');
  }
});

// ============================================================================
// TICKETS
// ============================================================================
const TICKET_SELECT = `
  SELECT
    t.*,
    b.booking_reference,
    p.first_name || ' ' || p.last_name AS passenger_name,
    f.flight_number
  FROM Ticket t
  INNER JOIN Booking b ON t.booking_id = b.booking_id
  INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
  INNER JOIN FlightTable f ON b.flight_id = f.flight_id
`;

apiRouter.get('/tickets', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const { page, limit, offset } = getPagination(req);
    const where = search
      ? "WHERE t.ticket_number LIKE ? OR b.booking_reference LIKE ? OR p.first_name || ' ' || p.last_name LIKE ?"
      : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM Ticket t
           INNER JOIN Booking b ON t.booking_id = b.booking_id
           INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
           ${where}`,
        )
        .get(...params) as { count: number }
    ).count;
    const rows = db
      .prepare(`${TICKET_SELECT} ${where} ORDER BY t.ticket_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Ticket');
  }
});

apiRouter.post('/tickets', (req, res) => {
  const data = validateBody(ticketSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO Ticket (booking_id, ticket_number, ticket_class, fare_amount, issued_date, ticket_status) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(data.booking_id, data.ticket_number, data.ticket_class, data.fare_amount, data.issued_date, data.ticket_status);
    const created = db.prepare(`${TICKET_SELECT} WHERE t.ticket_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Ticket');
  }
});

apiRouter.put('/tickets/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(ticketSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Ticket SET booking_id = ?, ticket_number = ?, ticket_class = ?, fare_amount = ?, issued_date = ?, ticket_status = ? WHERE ticket_id = ?',
      )
      .run(
        data.booking_id,
        data.ticket_number,
        data.ticket_class,
        data.fare_amount,
        data.issued_date,
        data.ticket_status,
        id,
      );
    if (result.changes === 0) return sendError(res, 404, 'Ticket not found.');
    const updated = db.prepare(`${TICKET_SELECT} WHERE t.ticket_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Ticket');
  }
});

apiRouter.patch('/tickets/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(ticketStatusPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db.prepare('UPDATE Ticket SET ticket_status = ? WHERE ticket_id = ?').run(data.ticket_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Ticket not found.');
    const updated = db.prepare(`${TICKET_SELECT} WHERE t.ticket_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Ticket');
  }
});

apiRouter.delete('/tickets/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Ticket WHERE ticket_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Ticket not found.');
    sendSuccess(res, { deleted: true, ticket_id: id });
  } catch (err) {
    handleDbError(res, err, 'Ticket');
  }
});

// ============================================================================
// PAYMENTS
// ============================================================================
const PAYMENT_SELECT = `
  SELECT
    pay.*,
    b.booking_reference,
    p.first_name || ' ' || p.last_name AS passenger_name,
    f.flight_number
  FROM Payment pay
  INNER JOIN Booking b ON pay.booking_id = b.booking_id
  INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
  INNER JOIN FlightTable f ON b.flight_id = f.flight_id
`;

apiRouter.get('/payments', (req, res) => {
  try {
    const db = getDb();
    const method = String(req.query.method ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const { page, limit, offset } = getPagination(req);

    const conditions: string[] = [];
    const params: string[] = [];
    if (method) {
      conditions.push('pay.payment_method = ?');
      params.push(method);
    }
    if (status) {
      conditions.push('pay.payment_status = ?');
      params.push(status);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (
      db.prepare(`SELECT COUNT(*) AS count FROM Payment pay ${whereClause}`).get(...params) as { count: number }
    ).count;

    const rows = db
      .prepare(`${PAYMENT_SELECT} ${whereClause} ORDER BY pay.payment_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    const allAmounts = (
      db.prepare(`SELECT pay.amount FROM Payment pay ${whereClause}`).all(...params) as { amount: number }[]
    ).map((r) => r.amount);

    const summary = computePaymentStats(allAmounts);
    sendSuccess(res, { records: rows, summary }, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Payment');
  }
});

apiRouter.post('/payments', (req, res) => {
  const data = validateBody(paymentSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    db.exec('BEGIN TRANSACTION;');
    const info = db
      .prepare(
        'INSERT INTO Payment (booking_id, amount, payment_method, payment_date, payment_status) VALUES (?, ?, ?, ?, ?)',
      )
      .run(data.booking_id, data.amount, data.payment_method, data.payment_date, data.payment_status);
    if (data.payment_status === 'Paid') {
      db.prepare("UPDATE Booking SET booking_status = 'Confirmed' WHERE booking_id = ? AND booking_status = 'Pending'").run(
        data.booking_id,
      );
    }
    db.exec('COMMIT;');
    const created = db.prepare(`${PAYMENT_SELECT} WHERE pay.payment_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    try {
      getDb().exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    handleDbError(res, err, 'Payment');
  }
});

apiRouter.put('/payments/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(paymentSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Payment SET booking_id = ?, amount = ?, payment_method = ?, payment_date = ?, payment_status = ? WHERE payment_id = ?',
      )
      .run(data.booking_id, data.amount, data.payment_method, data.payment_date, data.payment_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Payment not found.');
    const updated = db.prepare(`${PAYMENT_SELECT} WHERE pay.payment_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Payment');
  }
});

apiRouter.patch('/payments/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(paymentStatusPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db.prepare('UPDATE Payment SET payment_status = ? WHERE payment_id = ?').run(data.payment_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Payment not found.');
    const updated = db.prepare(`${PAYMENT_SELECT} WHERE pay.payment_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Payment');
  }
});

apiRouter.delete('/payments/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Payment WHERE payment_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Payment not found.');
    sendSuccess(res, { deleted: true, payment_id: id });
  } catch (err) {
    handleDbError(res, err, 'Payment');
  }
});

// ============================================================================
// BAGGAGE
// ============================================================================
const BAGGAGE_SELECT = `
  SELECT
    bg.*,
    p.first_name || ' ' || p.last_name AS passenger_name,
    p.seat_number,
    f.flight_number
  FROM Baggage bg
  INNER JOIN PassengerTable p ON bg.passenger_id = p.passenger_id
  INNER JOIN FlightTable f ON bg.flight_id = f.flight_id
`;

apiRouter.get('/baggage', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const { page, limit, offset } = getPagination(req);
    const where = search
      ? "WHERE p.first_name || ' ' || p.last_name LIKE ? OR bg.tag_number LIKE ? OR f.flight_number LIKE ?"
      : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM Baggage bg
           INNER JOIN PassengerTable p ON bg.passenger_id = p.passenger_id
           INNER JOIN FlightTable f ON bg.flight_id = f.flight_id
           ${where}`,
        )
        .get(...params) as { count: number }
    ).count;
    const rows = db
      .prepare(`${BAGGAGE_SELECT} ${where} ORDER BY bg.baggage_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Baggage');
  }
});

apiRouter.post('/baggage', (req, res) => {
  const data = validateBody(baggageSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO Baggage (passenger_id, flight_id, tag_number, weight_kg, baggage_type, baggage_status) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(data.passenger_id, data.flight_id, data.tag_number, data.weight_kg, data.baggage_type, data.baggage_status);
    const created = db.prepare(`${BAGGAGE_SELECT} WHERE bg.baggage_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Baggage');
  }
});

apiRouter.put('/baggage/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(baggageSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Baggage SET passenger_id = ?, flight_id = ?, tag_number = ?, weight_kg = ?, baggage_type = ?, baggage_status = ? WHERE baggage_id = ?',
      )
      .run(data.passenger_id, data.flight_id, data.tag_number, data.weight_kg, data.baggage_type, data.baggage_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Baggage record not found.');
    const updated = db.prepare(`${BAGGAGE_SELECT} WHERE bg.baggage_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Baggage');
  }
});

apiRouter.patch('/baggage/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(baggageStatusPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db.prepare('UPDATE Baggage SET baggage_status = ? WHERE baggage_id = ?').run(data.baggage_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Baggage record not found.');
    const updated = db.prepare(`${BAGGAGE_SELECT} WHERE bg.baggage_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Baggage');
  }
});

apiRouter.delete('/baggage/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Baggage WHERE baggage_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Baggage record not found.');
    sendSuccess(res, { deleted: true, baggage_id: id });
  } catch (err) {
    handleDbError(res, err, 'Baggage');
  }
});

// ============================================================================
// CHECK-INS
// ============================================================================
const CHECKIN_SELECT = `
  SELECT
    c.*,
    p.first_name || ' ' || p.last_name AS passenger_name,
    p.seat_number,
    f.flight_number
  FROM CheckIn c
  INNER JOIN PassengerTable p ON c.passenger_id = p.passenger_id
  INNER JOIN FlightTable f ON c.flight_id = f.flight_id
`;

apiRouter.get('/checkins', (req, res) => {
  try {
    const db = getDb();
    const { page, limit, offset } = getPagination(req);
    const total = (db.prepare('SELECT COUNT(*) AS count FROM CheckIn').get() as { count: number }).count;
    const rows = db.prepare(`${CHECKIN_SELECT} ORDER BY c.checkin_id DESC LIMIT ? OFFSET ?`).all(limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'CheckIn');
  }
});

apiRouter.post('/checkins', (req, res) => {
  const data = validateBody(checkInSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO CheckIn (passenger_id, flight_id, checkin_time, checkin_method, checkin_status) VALUES (?, ?, ?, ?, ?)',
      )
      .run(data.passenger_id, data.flight_id, data.checkin_time, data.checkin_method, data.checkin_status);
    const created = db.prepare(`${CHECKIN_SELECT} WHERE c.checkin_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'CheckIn');
  }
});

apiRouter.put('/checkins/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(checkInSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE CheckIn SET passenger_id = ?, flight_id = ?, checkin_time = ?, checkin_method = ?, checkin_status = ? WHERE checkin_id = ?',
      )
      .run(data.passenger_id, data.flight_id, data.checkin_time, data.checkin_method, data.checkin_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Check-in record not found.');
    const updated = db.prepare(`${CHECKIN_SELECT} WHERE c.checkin_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'CheckIn');
  }
});

apiRouter.patch('/checkins/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(checkInStatusPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db.prepare('UPDATE CheckIn SET checkin_status = ? WHERE checkin_id = ?').run(data.checkin_status, id);
    if (result.changes === 0) return sendError(res, 404, 'Check-in record not found.');
    const updated = db.prepare(`${CHECKIN_SELECT} WHERE c.checkin_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'CheckIn');
  }
});

apiRouter.delete('/checkins/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM CheckIn WHERE checkin_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Check-in record not found.');
    sendSuccess(res, { deleted: true, checkin_id: id });
  } catch (err) {
    handleDbError(res, err, 'CheckIn');
  }
});

// ============================================================================
// BOARDING (BoardingTable) — Enforces Check-in Completed rule!
// ============================================================================
const BOARDING_SELECT = `
  SELECT
    bd.*,
    p.first_name || ' ' || p.last_name AS passenger_name,
    p.seat_number,
    f.flight_number,
    g.gate_number,
    ci.checkin_status
  FROM BoardingTable bd
  INNER JOIN PassengerTable p ON bd.passenger_id = p.passenger_id
  INNER JOIN FlightTable f ON bd.flight_id = f.flight_id
  INNER JOIN Gate g ON bd.gate_id = g.gate_id
  LEFT JOIN CheckIn ci ON ci.passenger_id = bd.passenger_id AND ci.flight_id = bd.flight_id
`;

apiRouter.get('/boarding', (req, res) => {
  try {
    const db = getDb();
    const { page, limit, offset } = getPagination(req);
    const total = (db.prepare('SELECT COUNT(*) AS count FROM BoardingTable').get() as { count: number }).count;
    const rows = db.prepare(`${BOARDING_SELECT} ORDER BY bd.boarding_id DESC LIMIT ? OFFSET ?`).all(limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Boarding');
  }
});

apiRouter.post('/boarding', (req, res) => {
  const data = validateBody(boardingSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    if (data.boarding_status === 'Boarded') {
      const checkIn = db
        .prepare('SELECT checkin_status FROM CheckIn WHERE passenger_id = ? AND flight_id = ?')
        .get(data.passenger_id, data.flight_id) as { checkin_status?: string } | undefined;
      if (!canMarkBoarded(checkIn?.checkin_status)) {
        return sendError(
          res,
          422,
          'Boarding blocked: Passenger must have a Completed check-in record for this flight before marking as Boarded.',
        );
      }
    }

    const info = db
      .prepare(
        'INSERT INTO BoardingTable (passenger_id, flight_id, gate_id, boarding_group, boarding_time, boarding_status) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        data.passenger_id,
        data.flight_id,
        data.gate_id,
        data.boarding_group,
        data.boarding_time,
        data.boarding_status,
      );
    const created = db.prepare(`${BOARDING_SELECT} WHERE bd.boarding_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Boarding');
  }
});

apiRouter.patch('/boarding/:id/status', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(boardingPatchSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM BoardingTable WHERE boarding_id = ?').get(id) as
      | { passenger_id: number; flight_id: number; boarding_status: string; boarding_group: string }
      | undefined;
    if (!existing) return sendError(res, 404, 'Boarding record not found.');

    const nextStatus = data.boarding_status ?? existing.boarding_status;
    const nextGroup = data.boarding_group ?? existing.boarding_group;

    if (nextStatus === 'Boarded') {
      const checkIn = db
        .prepare('SELECT checkin_status FROM CheckIn WHERE passenger_id = ? AND flight_id = ?')
        .get(existing.passenger_id, existing.flight_id) as { checkin_status?: string } | undefined;

      if (!canMarkBoarded(checkIn?.checkin_status)) {
        return sendError(
          res,
          422,
          'Boarding blocked: Passenger check-in must be Completed before boarding can be confirmed.',
        );
      }
    }

    db.prepare('UPDATE BoardingTable SET boarding_status = ?, boarding_group = ? WHERE boarding_id = ?').run(
      nextStatus,
      nextGroup,
      id,
    );
    const updated = db.prepare(`${BOARDING_SELECT} WHERE bd.boarding_id = ?`).get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Boarding');
  }
});

apiRouter.delete('/boarding/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM BoardingTable WHERE boarding_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Boarding record not found.');
    sendSuccess(res, { deleted: true, boarding_id: id });
  } catch (err) {
    handleDbError(res, err, 'Boarding');
  }
});

// ============================================================================
// CREW & FLIGHT CREW
// ============================================================================
apiRouter.get('/crew', (req, res) => {
  try {
    const db = getDb();
    const search = String(req.query.search ?? '').trim();
    const { page, limit, offset } = getPagination(req);
    const where = search
      ? "WHERE first_name || ' ' || last_name LIKE ? OR license_number LIKE ? OR crew_role LIKE ?"
      : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const total = (db.prepare(`SELECT COUNT(*) AS count FROM Crew ${where}`).get(...params) as { count: number }).count;
    const rows = db
      .prepare(`SELECT * FROM Crew ${where} ORDER BY crew_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'Crew');
  }
});

apiRouter.post('/crew', (req, res) => {
  const data = validateBody(crewSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO Crew (first_name, last_name, crew_role, license_number, contact_number, crew_status) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(data.first_name, data.last_name, data.crew_role, data.license_number, data.contact_number, data.crew_status);
    const created = db.prepare('SELECT * FROM Crew WHERE crew_id = ?').get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'Crew');
  }
});

apiRouter.put('/crew/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  const data = validateBody(crewSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE Crew SET first_name = ?, last_name = ?, crew_role = ?, license_number = ?, contact_number = ?, crew_status = ? WHERE crew_id = ?',
      )
      .run(
        data.first_name,
        data.last_name,
        data.crew_role,
        data.license_number,
        data.contact_number,
        data.crew_status,
        id,
      );
    if (result.changes === 0) return sendError(res, 404, 'Crew member not found.');
    const updated = db.prepare('SELECT * FROM Crew WHERE crew_id = ?').get(id);
    sendSuccess(res, updated);
  } catch (err) {
    handleDbError(res, err, 'Crew');
  }
});

apiRouter.delete('/crew/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM Crew WHERE crew_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Crew member not found.');
    sendSuccess(res, { deleted: true, crew_id: id });
  } catch (err) {
    handleDbError(res, err, 'Crew');
  }
});

const FLIGHT_CREW_SELECT = `
  SELECT
    fc.*,
    f.flight_number,
    f.flight_date,
    f.departure_time,
    dep.airport_code AS departure_code,
    dest.airport_code AS destination_code,
    c.first_name || ' ' || c.last_name AS crew_name,
    c.crew_role,
    c.license_number
  FROM FlightCrew fc
  INNER JOIN FlightTable f ON fc.flight_id = f.flight_id
  INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
  INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
  INNER JOIN Crew c ON fc.crew_id = c.crew_id
`;

apiRouter.get('/flight-crew', (req, res) => {
  try {
    const db = getDb();
    const { page, limit, offset } = getPagination(req);
    const total = (db.prepare('SELECT COUNT(*) AS count FROM FlightCrew').get() as { count: number }).count;
    const rows = db
      .prepare(`${FLIGHT_CREW_SELECT} ORDER BY fc.flight_crew_id DESC LIMIT ? OFFSET ?`)
      .all(limit, offset);
    sendSuccess(res, rows, 200, { page, limit, total });
  } catch (err) {
    handleDbError(res, err, 'FlightCrew');
  }
});

apiRouter.post('/flight-crew', (req, res) => {
  const data = validateBody(flightCrewSchema, req.body, res);
  if (!data) return;
  try {
    const db = getDb();
    const info = db
      .prepare('INSERT INTO FlightCrew (flight_id, crew_id, assigned_role, shift_date) VALUES (?, ?, ?, ?)')
      .run(data.flight_id, data.crew_id, data.assigned_role, data.shift_date);
    const created = db.prepare(`${FLIGHT_CREW_SELECT} WHERE fc.flight_crew_id = ?`).get(info.lastInsertRowid);
    sendSuccess(res, created, 201);
  } catch (err) {
    handleDbError(res, err, 'FlightCrew');
  }
});

apiRouter.delete('/flight-crew/:id', (req, res) => {
  const id = parseIdParam(req, res);
  if (!id) return;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM FlightCrew WHERE flight_crew_id = ?').run(id);
    if (result.changes === 0) return sendError(res, 404, 'Flight crew assignment not found.');
    sendSuccess(res, { deleted: true, flight_crew_id: id });
  } catch (err) {
    handleDbError(res, err, 'FlightCrew');
  }
});

// ============================================================================
// REPORTS & SQL CONCEPT DEMONSTRATIONS
// ============================================================================
apiRouter.get('/reports/flights', (req, res) => {
  try {
    const db = getDb();
    const date = String(req.query.date ?? '').trim();

    const byStatus = db
      .prepare(
        `SELECT flight_status, COUNT(*) AS flight_count
         FROM FlightTable
         GROUP BY flight_status
         ORDER BY flight_count DESC`,
      )
      .all();

    const byAirline = db
      .prepare(
        `SELECT al.airline_code, al.airline_name, COUNT(f.flight_id) AS flight_count
         FROM Airline al
         LEFT JOIN FlightTable f ON al.airline_id = f.airline_id
         GROUP BY al.airline_id, al.airline_code, al.airline_name
         HAVING COUNT(f.flight_id) >= 0
         ORDER BY flight_count DESC`,
      )
      .all();

    const scheduledAndDelayed = db
      .prepare(
        `SELECT f.flight_number, al.airline_name, dep.airport_code AS departure_code, dest.airport_code AS destination_code,
                f.flight_date, f.departure_time, f.flight_status
         FROM FlightTable f
         INNER JOIN Airline al ON f.airline_id = al.airline_id
         INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
         INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
         WHERE f.flight_status IN ('Scheduled', 'Delayed')
         ORDER BY f.flight_date ASC, f.departure_time ASC`,
      )
      .all();

    const flightsByDate = date
      ? db
          .prepare(
            `SELECT f.flight_number, al.airline_name, dep.airport_code AS departure_code, dest.airport_code AS destination_code,
                    f.flight_date, f.departure_time, f.flight_status
             FROM FlightTable f
             INNER JOIN Airline al ON f.airline_id = al.airline_id
             INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
             INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
             WHERE f.flight_date = ?
             ORDER BY f.departure_time ASC`,
          )
          .all(date)
      : db
          .prepare(
            `SELECT f.flight_number, al.airline_name, dep.airport_code AS departure_code, dest.airport_code AS destination_code,
                    f.flight_date, f.departure_time, f.flight_status
             FROM FlightTable f
             INNER JOIN Airline al ON f.airline_id = al.airline_id
             INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
             INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
             ORDER BY f.flight_date ASC, f.departure_time ASC`,
          )
          .all();

    const aircraftWithoutFlights = db
      .prepare(
        `SELECT ac.registration_no, ac.model, al.airline_name
         FROM Aircraft ac
         INNER JOIN Airline al ON ac.airline_id = al.airline_id
         WHERE ac.aircraft_id NOT IN (SELECT DISTINCT aircraft_id FROM FlightTable)`,
      )
      .all();

    sendSuccess(res, {
      byStatus,
      byAirline,
      scheduledAndDelayed,
      flightsByDate,
      aircraftWithoutFlights,
    });
  } catch (err) {
    handleDbError(res, err, 'Flight Report');
  }
});

apiRouter.get('/reports/passengers', (_req, res) => {
  try {
    const db = getDb();

    const passengersPerFlight = db
      .prepare(
        `SELECT f.flight_number, f.flight_date, al.airline_name, COUNT(p.passenger_id) AS passenger_count
         FROM FlightTable f
         INNER JOIN Airline al ON f.airline_id = al.airline_id
         LEFT JOIN PassengerTable p ON f.flight_id = p.flight_id
         GROUP BY f.flight_id, f.flight_number, f.flight_date, al.airline_name
         ORDER BY passenger_count DESC, f.flight_number ASC`,
      )
      .all();

    const passengerFlightJoin = db
      .prepare(
        `SELECT
           p.passenger_id,
           p.first_name || ' ' || p.last_name AS passenger_name,
           p.seat_number,
           f.flight_number,
           dep.airport_code AS departure_code,
           dest.airport_code AS destination_code,
           COALESCE(ci.checkin_status, 'Not Checked In') AS checkin_status,
           COALESCE(bd.boarding_status, 'Not Assigned') AS boarding_status
         FROM PassengerTable p
         INNER JOIN FlightTable f ON p.flight_id = f.flight_id
         INNER JOIN Airport dep ON f.departure_airport_id = dep.airport_id
         INNER JOIN Airport dest ON f.destination_airport_id = dest.airport_id
         LEFT JOIN CheckIn ci ON ci.passenger_id = p.passenger_id AND ci.flight_id = p.flight_id
         LEFT JOIN BoardingTable bd ON bd.passenger_id = p.passenger_id AND bd.flight_id = p.flight_id
         ORDER BY f.flight_number ASC, p.seat_number ASC`,
      )
      .all();

    // RIGHT JOIN example: Gates with any assigned boarding records
    const gateBoardingRightJoin = db
      .prepare(
        `SELECT
           g.gate_number,
           g.gate_status,
           COUNT(bd.boarding_id) AS boarding_assignments
         FROM BoardingTable bd
         RIGHT JOIN Gate g ON bd.gate_id = g.gate_id
         GROUP BY g.gate_id, g.gate_number, g.gate_status
         ORDER BY boarding_assignments DESC, g.gate_number ASC`,
      )
      .all();

    sendSuccess(res, {
      passengersPerFlight,
      passengerFlightJoin,
      gateBoardingRightJoin,
    });
  } catch (err) {
    handleDbError(res, err, 'Passenger Report');
  }
});

apiRouter.get('/reports/payments', (_req, res) => {
  try {
    const db = getDb();

    const totals = db
      .prepare(
        `SELECT
           COUNT(*) AS total_transactions,
           COALESCE(SUM(amount), 0) AS total_amount,
           COALESCE(ROUND(AVG(amount)), 0) AS average_amount,
           COALESCE(MAX(amount), 0) AS highest_amount,
           COALESCE(MIN(amount), 0) AS lowest_amount
         FROM Payment`,
      )
      .get();

    const byMethod = db
      .prepare(
        `SELECT
           payment_method,
           COUNT(*) AS transaction_count,
           SUM(amount) AS total_amount,
           ROUND(AVG(amount)) AS average_amount
         FROM Payment
         GROUP BY payment_method
         HAVING COUNT(*) >= 1
         ORDER BY total_amount DESC`,
      )
      .all();

    const aboveAveragePayments = db
      .prepare(
        `SELECT
           pay.payment_id,
           b.booking_reference,
           p.first_name || ' ' || p.last_name AS passenger_name,
           pay.amount,
           pay.payment_method,
           pay.payment_status
         FROM Payment pay
         INNER JOIN Booking b ON pay.booking_id = b.booking_id
         INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
         WHERE pay.amount > (SELECT AVG(amount) FROM Payment)
         ORDER BY pay.amount DESC`,
      )
      .all();

    sendSuccess(res, {
      totals,
      byMethod,
      aboveAveragePayments,
    });
  } catch (err) {
    handleDbError(res, err, 'Payment Report');
  }
});

// Safe isolated SQL Transaction demonstration (BEGIN / SAVEPOINT / ROLLBACK TO SAVEPOINT / ROLLBACK)
apiRouter.post('/reports/transaction-demo', (req, res) => {
  const mode = req.body?.mode === 'commit_after_savepoint' ? 'commit_after_savepoint' : 'full_rollback';
  const db = getDb();
  const steps: { step: string; sql: string; detail: string }[] = [];

  try {
    const beforeCount = (db.prepare('SELECT COUNT(*) AS count FROM Airport').get() as { count: number }).count;
    steps.push({
      step: '1. Baseline Check',
      sql: 'SELECT COUNT(*) FROM Airport;',
      detail: `Airport count before transaction: ${beforeCount}`,
    });

    db.exec('BEGIN TRANSACTION;');
    steps.push({
      step: '2. Start Transaction',
      sql: 'BEGIN TRANSACTION;',
      detail: 'Opened isolated database transaction.',
    });

    const tempCode = `TMP${Date.now().toString().slice(-4)}`;
    db.prepare('INSERT INTO Airport (airport_code, airport_name, city, country) VALUES (?, ?, ?, ?)').run(
      tempCode,
      'Temporary Demonstration Airport',
      'Test City',
      'Test Country',
    );
    steps.push({
      step: '3. Insert Record',
      sql: `INSERT INTO Airport (airport_code, airport_name, city, country) VALUES ('${tempCode}', 'Temporary Demonstration Airport', 'Test City', 'Test Country');`,
      detail: `Inserted temporary row ${tempCode} inside uncommitted transaction.`,
    });

    db.exec('SAVEPOINT sp_after_insert;');
    steps.push({
      step: '4. Create Savepoint',
      sql: 'SAVEPOINT sp_after_insert;',
      detail: 'Marked safe restore point after first insert.',
    });

    db.prepare('UPDATE Airport SET city = ? WHERE airport_code = ?').run('Modified City', tempCode);
    steps.push({
      step: '5. Update After Savepoint',
      sql: `UPDATE Airport SET city = 'Modified City' WHERE airport_code = '${tempCode}';`,
      detail: 'Modified city inside transaction after savepoint.',
    });

    db.exec('ROLLBACK TO SAVEPOINT sp_after_insert;');
    steps.push({
      step: '6. Rollback To Savepoint',
      sql: 'ROLLBACK TO SAVEPOINT sp_after_insert;',
      detail: 'Reverted city modification while preserving state up to sp_after_insert.',
    });

    // Always roll back the outer demo transaction so production/sample tables stay untouched
    db.exec('ROLLBACK;');
    steps.push({
      step: mode === 'commit_after_savepoint' ? '7. Cleanup Outer Rollback' : '7. Full Rollback',
      sql: 'ROLLBACK;',
      detail: 'Rolled back outer demonstration transaction so the 15 sample tables remain cleanly unaltered.',
    });

    const afterCount = (db.prepare('SELECT COUNT(*) AS count FROM Airport').get() as { count: number }).count;
    steps.push({
      step: '8. Post-Transaction Check',
      sql: 'SELECT COUNT(*) FROM Airport;',
      detail: `Airport count after transaction: ${afterCount} (integrity preserved).`,
    });

    sendSuccess(res, {
      preserved: beforeCount === afterCount,
      beforeCount,
      afterCount,
      steps,
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore
    }
    handleDbError(res, err, 'Transaction Demo');
  }
});
