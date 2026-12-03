import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'flight_management_system.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  initializeSchema(db);
  seedDatabaseIfEmpty(db);

  dbInstance = db;
  return db;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Airport (
      airport_id INTEGER PRIMARY KEY AUTOINCREMENT,
      airport_code TEXT NOT NULL UNIQUE,
      airport_name TEXT NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Airline (
      airline_id INTEGER PRIMARY KEY AUTOINCREMENT,
      airline_code TEXT NOT NULL UNIQUE,
      airline_name TEXT NOT NULL,
      country TEXT NOT NULL,
      contact_email TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Aircraft (
      aircraft_id INTEGER PRIMARY KEY AUTOINCREMENT,
      airline_id INTEGER NOT NULL,
      registration_no TEXT NOT NULL UNIQUE,
      model TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      aircraft_status TEXT NOT NULL,
      FOREIGN KEY (airline_id) REFERENCES Airline(airline_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Terminal (
      terminal_id INTEGER PRIMARY KEY AUTOINCREMENT,
      airport_id INTEGER NOT NULL,
      terminal_name TEXT NOT NULL,
      terminal_type TEXT NOT NULL,
      FOREIGN KEY (airport_id) REFERENCES Airport(airport_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Gate (
      gate_id INTEGER PRIMARY KEY AUTOINCREMENT,
      terminal_id INTEGER NOT NULL,
      gate_number TEXT NOT NULL,
      gate_status TEXT NOT NULL,
      FOREIGN KEY (terminal_id) REFERENCES Terminal(terminal_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS FlightTable (
      flight_id INTEGER PRIMARY KEY AUTOINCREMENT,
      flight_number TEXT NOT NULL UNIQUE,
      airline_id INTEGER NOT NULL,
      aircraft_id INTEGER NOT NULL,
      departure_airport_id INTEGER NOT NULL,
      destination_airport_id INTEGER NOT NULL,
      gate_id INTEGER NOT NULL,
      flight_date TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      arrival_time TEXT NOT NULL,
      flight_status TEXT NOT NULL,
      FOREIGN KEY (airline_id) REFERENCES Airline(airline_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (aircraft_id) REFERENCES Aircraft(aircraft_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (departure_airport_id) REFERENCES Airport(airport_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (destination_airport_id) REFERENCES Airport(airport_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (gate_id) REFERENCES Gate(gate_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS PassengerTable (
      passenger_id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      email TEXT NOT NULL,
      passport_no TEXT NOT NULL,
      flight_id INTEGER NOT NULL,
      seat_number TEXT NOT NULL,
      FOREIGN KEY (flight_id) REFERENCES FlightTable(flight_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Booking (
      booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
      passenger_id INTEGER NOT NULL,
      flight_id INTEGER NOT NULL,
      booking_reference TEXT NOT NULL UNIQUE,
      booking_date TEXT NOT NULL,
      booking_status TEXT NOT NULL,
      FOREIGN KEY (passenger_id) REFERENCES PassengerTable(passenger_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (flight_id) REFERENCES FlightTable(flight_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Ticket (
      ticket_id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      ticket_number TEXT NOT NULL UNIQUE,
      ticket_class TEXT NOT NULL,
      fare_amount INTEGER NOT NULL,
      issued_date TEXT NOT NULL,
      ticket_status TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES Booking(booking_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Baggage (
      baggage_id INTEGER PRIMARY KEY AUTOINCREMENT,
      passenger_id INTEGER NOT NULL,
      flight_id INTEGER NOT NULL,
      tag_number TEXT NOT NULL UNIQUE,
      weight_kg INTEGER NOT NULL,
      baggage_type TEXT NOT NULL,
      baggage_status TEXT NOT NULL,
      FOREIGN KEY (passenger_id) REFERENCES PassengerTable(passenger_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (flight_id) REFERENCES FlightTable(flight_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS CheckIn (
      checkin_id INTEGER PRIMARY KEY AUTOINCREMENT,
      passenger_id INTEGER NOT NULL,
      flight_id INTEGER NOT NULL,
      checkin_time TEXT NOT NULL,
      checkin_method TEXT NOT NULL,
      checkin_status TEXT NOT NULL,
      FOREIGN KEY (passenger_id) REFERENCES PassengerTable(passenger_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (flight_id) REFERENCES FlightTable(flight_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS BoardingTable (
      boarding_id INTEGER PRIMARY KEY AUTOINCREMENT,
      passenger_id INTEGER NOT NULL,
      flight_id INTEGER NOT NULL,
      gate_id INTEGER NOT NULL,
      boarding_group TEXT NOT NULL,
      boarding_time TEXT NOT NULL,
      boarding_status TEXT NOT NULL,
      FOREIGN KEY (passenger_id) REFERENCES PassengerTable(passenger_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (flight_id) REFERENCES FlightTable(flight_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (gate_id) REFERENCES Gate(gate_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Crew (
      crew_id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      crew_role TEXT NOT NULL,
      license_number TEXT NOT NULL UNIQUE,
      contact_number TEXT NOT NULL,
      crew_status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS FlightCrew (
      flight_crew_id INTEGER PRIMARY KEY AUTOINCREMENT,
      flight_id INTEGER NOT NULL,
      crew_id INTEGER NOT NULL,
      assigned_role TEXT NOT NULL,
      shift_date TEXT NOT NULL,
      FOREIGN KEY (flight_id) REFERENCES FlightTable(flight_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (crew_id) REFERENCES Crew(crew_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Payment (
      payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      payment_date TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES Booking(booking_id) ON UPDATE CASCADE ON DELETE RESTRICT
    );
  `);
}

function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM Airport').get() as { count: number };
  if (row && row.count > 0) {
    return;
  }

  db.exec(`
    BEGIN TRANSACTION;

    INSERT INTO Airport (airport_id, airport_code, airport_name, city, country) VALUES
    (1, 'MNL', 'Ninoy Aquino International Airport', 'Manila', 'Philippines'),
    (2, 'CEB', 'Mactan-Cebu International Airport', 'Cebu', 'Philippines'),
    (3, 'DVO', 'Francisco Bangoy International Airport', 'Davao', 'Philippines'),
    (4, 'SIN', 'Singapore Changi Airport', 'Singapore', 'Singapore'),
    (5, 'NRT', 'Narita International Airport', 'Tokyo', 'Japan'),
    (6, 'HKG', 'Hong Kong International Airport', 'Hong Kong', 'China');

    INSERT INTO Airline (airline_id, airline_code, airline_name, country, contact_email) VALUES
    (1, 'PR', 'Philippine Airlines', 'Philippines', 'ops@philippineairlines.ph'),
    (2, '5J', 'Cebu Pacific Air', 'Philippines', 'dispatch@cebupacificair.ph'),
    (3, 'Z2', 'Philippines AirAsia', 'Philippines', 'flightops@airasia.ph'),
    (4, 'SQ', 'Singapore Airlines', 'Singapore', 'control@singaporeair.sg'),
    (5, 'NH', 'All Nippon Airways', 'Japan', 'operations@ana.co.jp');

    INSERT INTO Aircraft (aircraft_id, airline_id, registration_no, model, manufacturer, capacity, aircraft_status) VALUES
    (1, 1, 'RP-C7772', 'Boeing 777-300ER', 'Boeing', 370, 'Active'),
    (2, 1, 'RP-C3501', 'Airbus A350-900', 'Airbus', 295, 'Active'),
    (3, 2, 'RP-C3218', 'Airbus A321neo', 'Airbus', 236, 'Active'),
    (4, 2, 'RP-C3390', 'Airbus A330-900neo', 'Airbus', 459, 'Active'),
    (5, 3, 'RP-C8942', 'Airbus A320-200', 'Airbus', 180, 'Active'),
    (6, 4, '9V-SKU', 'Airbus A380-800', 'Airbus', 471, 'Active'),
    (7, 4, '9V-SHM', 'Boeing 787-10', 'Boeing', 337, 'Maintenance'),
    (8, 5, 'JA892A', 'Boeing 787-9', 'Boeing', 246, 'Active');

    INSERT INTO Terminal (terminal_id, airport_id, terminal_name, terminal_type) VALUES
    (1, 1, 'Terminal 1', 'International'),
    (2, 1, 'Terminal 2', 'Domestic'),
    (3, 1, 'Terminal 3', 'International & Domestic'),
    (4, 2, 'Terminal 1', 'Domestic'),
    (5, 2, 'Terminal 2', 'International'),
    (6, 3, 'Main Terminal', 'Domestic & International'),
    (7, 4, 'Terminal 3', 'International'),
    (8, 5, 'Terminal 1 South', 'International');

    INSERT INTO Gate (gate_id, terminal_id, gate_number, gate_status) VALUES
    (1, 1, 'G01', 'Occupied'),
    (2, 1, 'G04', 'Available'),
    (3, 2, 'G12', 'Occupied'),
    (4, 3, 'G105', 'Occupied'),
    (5, 3, 'G112', 'Available'),
    (6, 4, 'G02', 'Available'),
    (7, 5, 'G18', 'Occupied'),
    (8, 6, 'G03', 'Available'),
    (9, 7, 'A14', 'Occupied'),
    (10, 8, 'S32', 'Maintenance');

    INSERT INTO FlightTable (flight_id, flight_number, airline_id, aircraft_id, departure_airport_id, destination_airport_id, gate_id, flight_date, departure_time, arrival_time, flight_status) VALUES
    (1, 'PR102', 1, 1, 1, 5, 1, '2026-12-03', '07:45', '13:10', 'Scheduled'),
    (2, '5J561', 2, 3, 1, 2, 3, '2026-12-03', '08:30', '09:55', 'Boarding'),
    (3, 'Z2612', 3, 5, 1, 3, 4, '2026-12-03', '09:15', '11:10', 'Delayed'),
    (4, 'SQ915', 4, 6, 1, 4, 5, '2026-12-03', '10:40', '14:25', 'Scheduled'),
    (5, 'NH820', 5, 8, 1, 5, 2, '2026-12-03', '11:50', '17:15', 'Scheduled'),
    (6, 'PR300', 1, 2, 1, 6, 1, '2026-12-03', '13:05', '15:25', 'Delayed'),
    (7, '5J240', 2, 4, 2, 6, 7, '2026-12-03', '14:20', '17:10', 'Scheduled'),
    (8, 'SQ917', 4, 6, 4, 1, 9, '2026-12-03', '16:00', '19:45', 'Departed'),
    (9, 'Z2350', 3, 5, 3, 1, 8, '2026-12-04', '06:50', '08:45', 'Scheduled'),
    (10, 'PR432', 1, 2, 1, 5, 2, '2026-12-04', '15:10', '20:30', 'Cancelled');

    INSERT INTO PassengerTable (passenger_id, first_name, last_name, contact_number, email, passport_no, flight_id, seat_number) VALUES
    (1, 'Mateo', 'Reyes', '+63 917 412 8801', 'mateo.reyes@example.ph', 'P4819201A', 1, '12A'),
    (2, 'Clara', 'Santos', '+63 918 552 3104', 'clara.santos@example.ph', 'P5920184B', 2, '04C'),
    (3, 'Lorenzo', 'Villanueva', '+63 920 331 9920', 'lorenzo.v@example.ph', 'P6019283C', 2, '08F'),
    (4, 'Sofia', 'Mendoza', '+63 917 890 4412', 'sofia.mendoza@example.ph', 'P7120495D', 3, '15B'),
    (5, 'Daniel', 'Tan', '+65 9123 4410', 'daniel.tan@example.sg', 'E8821049S', 4, '02A'),
    (6, 'Haruka', 'Sato', '+81 90 3412 8890', 'haruka.sato@example.jp', 'TZ4910284', 5, '19D'),
    (7, 'Bianca', 'Navarro', '+63 927 615 7203', 'bianca.navarro@example.ph', 'P8839201E', 6, '22E'),
    (8, 'Gabriel', 'Cruz', '+63 919 774 2019', 'gabriel.cruz@example.ph', 'P3301928F', 7, '11A'),
    (9, 'Wei Lin', 'Chua', '+65 9876 2310', 'weilin.chua@example.sg', 'E7739102S', 8, '06K'),
    (10, 'Patricia', 'Bautista', '+63 916 409 1185', 'patricia.b@example.ph', 'P9948102G', 9, '14C');

    INSERT INTO Booking (booking_id, passenger_id, flight_id, booking_reference, booking_date, booking_status) VALUES
    (1, 1, 1, 'BK-1001', '2026-11-18', 'Confirmed'),
    (2, 2, 2, 'BK-1002', '2026-11-20', 'Confirmed'),
    (3, 3, 2, 'BK-1003', '2026-11-21', 'Confirmed'),
    (4, 4, 3, 'BK-1004', '2026-11-22', 'Confirmed'),
    (5, 5, 4, 'BK-1005', '2026-11-24', 'Confirmed'),
    (6, 6, 5, 'BK-1006', '2026-11-25', 'Pending'),
    (7, 7, 6, 'BK-1007', '2026-11-26', 'Confirmed'),
    (8, 8, 7, 'BK-1008', '2026-11-28', 'Confirmed'),
    (9, 9, 8, 'BK-1009', '2026-11-29', 'Confirmed'),
    (10, 10, 9, 'BK-1010', '2026-12-01', 'Cancelled');

    INSERT INTO Ticket (ticket_id, booking_id, ticket_number, ticket_class, fare_amount, issued_date, ticket_status) VALUES
    (1, 1, 'TKT-770101', 'Business', 42500, '2026-11-18', 'Issued'),
    (2, 2, 'TKT-770102', 'Economy', 4850, '2026-11-20', 'Issued'),
    (3, 3, 'TKT-770103', 'Economy', 5100, '2026-11-21', 'Issued'),
    (4, 4, 'TKT-770104', 'Economy', 3900, '2026-11-22', 'Issued'),
    (5, 5, 'TKT-770105', 'Business', 38900, '2026-11-24', 'Issued'),
    (6, 6, 'TKT-770106', 'Premium Economy', 26400, '2026-11-25', 'Issued'),
    (7, 7, 'TKT-770107', 'Economy', 11200, '2026-11-26', 'Issued'),
    (8, 8, 'TKT-770108', 'Economy', 9800, '2026-11-28', 'Issued'),
    (9, 9, 'TKT-770109', 'Business', 34500, '2026-11-29', 'Used'),
    (10, 10, 'TKT-770110', 'Economy', 4200, '2026-12-01', 'Refunded');

    INSERT INTO Baggage (baggage_id, passenger_id, flight_id, tag_number, weight_kg, baggage_type, baggage_status) VALUES
    (1, 1, 1, 'BAG-8801', 23, 'Checked', 'Checked'),
    (2, 2, 2, 'BAG-8802', 18, 'Checked', 'Loaded'),
    (3, 3, 2, 'BAG-8803', 20, 'Checked', 'Loaded'),
    (4, 4, 3, 'BAG-8804', 15, 'Checked', 'In Transit'),
    (5, 5, 4, 'BAG-8805', 28, 'Checked', 'Checked'),
    (6, 7, 6, 'BAG-8806', 21, 'Checked', 'Delayed'),
    (7, 8, 7, 'BAG-8807', 19, 'Checked', 'Checked'),
    (8, 9, 8, 'BAG-8808', 25, 'Checked', 'Claimed');

    INSERT INTO CheckIn (checkin_id, passenger_id, flight_id, checkin_time, checkin_method, checkin_status) VALUES
    (1, 1, 1, '2026-12-03 05:15', 'Online', 'Completed'),
    (2, 2, 2, '2026-12-03 06:20', 'Counter', 'Completed'),
    (3, 3, 2, '2026-12-03 06:35', 'Kiosk', 'Completed'),
    (4, 4, 3, '2026-12-03 07:00', 'Online', 'Pending'),
    (5, 5, 4, '2026-12-03 08:10', 'Online', 'Completed'),
    (6, 7, 6, '2026-12-03 10:30', 'Counter', 'Pending'),
    (7, 8, 7, '2026-12-03 11:45', 'Kiosk', 'Completed'),
    (8, 9, 8, '2026-12-03 13:50', 'Counter', 'Completed');

    INSERT INTO BoardingTable (boarding_id, passenger_id, flight_id, gate_id, boarding_group, boarding_time, boarding_status) VALUES
    (1, 1, 1, 1, 'Group A', '2026-12-03 07:05', 'Not Boarded'),
    (2, 2, 2, 3, 'Group A', '2026-12-03 07:55', 'Boarded'),
    (3, 3, 2, 3, 'Group B', '2026-12-03 08:05', 'Boarded'),
    (4, 4, 3, 4, 'Group B', '2026-12-03 08:40', 'Not Boarded'),
    (5, 5, 4, 5, 'Group A', '2026-12-03 10:00', 'Not Boarded'),
    (6, 8, 7, 7, 'Group C', '2026-12-03 13:40', 'Not Boarded'),
    (7, 9, 8, 9, 'Group A', '2026-12-03 15:20', 'Boarded');

    INSERT INTO Crew (crew_id, first_name, last_name, crew_role, license_number, contact_number, crew_status) VALUES
    (1, 'Rafael', 'Aquino', 'Captain', 'CAAP-ATP-1042', '+63 917 110 2201', 'Active'),
    (2, 'Elena', 'Velasco', 'First Officer', 'CAAP-CPL-2098', '+63 917 220 3302', 'Active'),
    (3, 'Marcus', 'Lim', 'Purser', 'CAB-FA-4410', '+63 918 330 4403', 'Active'),
    (4, 'Tessa', 'Del Rosario', 'Flight Attendant', 'CAB-FA-4418', '+63 919 440 5504', 'Active'),
    (5, 'Kenji', 'Takahashi', 'Captain', 'JCAB-ATP-7731', '+81 80 5510 6605', 'Active'),
    (6, 'Amira', 'Hassan', 'Flight Attendant', 'CAAS-FA-8820', '+65 9660 7706', 'On Leave');

    INSERT INTO FlightCrew (flight_crew_id, flight_id, crew_id, assigned_role, shift_date) VALUES
    (1, 1, 1, 'Captain', '2026-12-03'),
    (2, 1, 2, 'First Officer', '2026-12-03'),
    (3, 1, 3, 'Lead Purser', '2026-12-03'),
    (4, 2, 4, 'Cabin Crew', '2026-12-03'),
    (5, 5, 5, 'Captain', '2026-12-03'),
    (6, 4, 3, 'Senior Purser', '2026-12-03');

    INSERT INTO Payment (payment_id, booking_id, amount, payment_method, payment_date, payment_status) VALUES
    (1, 1, 42500, 'Credit Card', '2026-11-18', 'Paid'),
    (2, 2, 4850, 'GCash', '2026-11-20', 'Paid'),
    (3, 3, 5100, 'Debit Card', '2026-11-21', 'Paid'),
    (4, 4, 3900, 'Bank Transfer', '2026-11-22', 'Paid'),
    (5, 5, 38900, 'Credit Card', '2026-11-24', 'Paid'),
    (6, 6, 26400, 'Bank Transfer', '2026-11-25', 'Pending'),
    (7, 7, 11200, 'Credit Card', '2026-11-26', 'Paid'),
    (8, 10, 4200, 'Credit Card', '2026-12-01', 'Refunded');

    COMMIT;
  `);
}
