<p align="center">
  <img src="./assets/r4-dash-light-collapsed.png" alt="AeroOps Dashboard Light" width="32%" />
  <img src="./assets/r4-dash-dark.png" alt="AeroOps Dashboard Dark" width="32%" />
  <img src="./assets/r4-flights-dark.png" alt="AeroOps Flights Dark" width="32%" />
</p>

<h1 align="center"> Flight Management System</h1>
<p align="center">
  <b>Flight Management, Built Around the Database.</b>
</p>

<p align="center">
  A full-stack academic project for the <b>Database Management System</b> subject,<br/>
  integrating frontend, backend, and relational database concepts into one working system.
</p>

<p align="center">
  <b>React · TypeScript · Express · Prisma · MySQL</b>
</p>

---

## Prepared By

**Prepared by:**  
**Tech Lead** — AJ RIENZE JOSOL  
**QA** — KATE LORENE OBENA  
**With Assistance of** — Rhassel Rivera  

**BSIS III — NCBIII**  
**Database Management Subject — Ms. Rigelyn Pacto**

---

## Overview

**AeroOps** is a **Flight Management System** developed as a school project for the **Database Management System** subject.  

The main purpose of this project is to demonstrate how a **relational database** can be designed, connected, and used in an actual working web application. Instead of limiting the project to plain SQL queries only, AeroOps extends the database into a functional system with a frontend and backend so that the stored data can be viewed, managed, and interacted with more realistically.

At its core, AeroOps is centered around the **`flight_management_system`** database, which contains **15 related tables** and **120 sample records**. The web application was built to show how those tables work together in real workflows such as flight management, passenger handling, booking, ticketing, baggage tracking, check-in, boarding, crew assignment, and payment monitoring.

This project is intended **for school purposes only**.

---

## Project Highlights

- **15 relational database tables**
- **120 sample records**
- **Frontend and backend integration**
- **REST API architecture**
- **Relational integrity with foreign keys**
- **CRUD operations**
- **Reports and SQL query demonstrations**
- **Modern, minimal, and responsive interface**
- **Built for academic and demonstration purposes**

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS |
| Routing | React Router |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Node.js, Express.js, TypeScript |
| ORM | Prisma |
| Validation | Zod |
| Database | MySQL 8.0 |
| Preview Runtime | SQLite (`node:sqlite`) |
| API Communication | Native Fetch API |

---

## Why This Project Matters

This project is not just a UI project and not just a SQL exercise.

AeroOps was created to show how **database concepts from class** can be applied in an actual information system. The database is the foundation, while the frontend and backend act as the tools that allow users to interact with the data properly.

In simple terms:

- **MySQL** stores the actual records
- **Prisma + Express** handle the logic and API
- **React** displays and manages the information in the browser

This makes the project more complete and closer to a real-world system while still staying within the scope of a school project.

---

## Database Design

The system is based on the **`flight_management_system`** database.

It contains **15 interconnected tables**:

1. **Airport**
2. **Airline**
3. **Aircraft**
4. **Terminal**
5. **Gate**
6. **FlightTable**
7. **PassengerTable**
8. **Booking**
9. **Ticket**
10. **Baggage**
11. **CheckIn**
12. **BoardingTable**
13. **Crew**
14. **FlightCrew**
15. **Payment**

### What the tables do

| Table | Purpose |
|---|---|
| Airport | Stores airport code, airport name, and city |
| Airline | Stores airline information |
| Aircraft | Stores aircraft model, capacity, and status |
| Terminal | Stores airport terminal information |
| Gate | Stores boarding gate information |
| FlightTable | Stores flight schedules and flight status |
| PassengerTable | Stores passenger details |
| Booking | Stores reservation records |
| Ticket | Stores ticket details |
| Baggage | Stores baggage information |
| CheckIn | Stores passenger check-in records |
| BoardingTable | Stores boarding information |
| Crew | Stores crew member details |
| FlightCrew | Connects crew members to flights |
| Payment | Stores booking payment records |

---

## Relational Logic

AeroOps uses **primary keys** and **foreign keys** to connect tables properly.

Examples:

- A **passenger** is linked to a **flight**
- A **booking** is linked to a **passenger** and a **flight**
- A **ticket** is linked to a **booking**
- A **payment** is linked to a **booking**
- A **crew member** is linked to a **flight** through **FlightCrew**

This setup makes the database more organized and avoids repeating the same information in multiple places.

For example, instead of writing full flight details in every passenger record, the system only stores the `FlightID`, then retrieves the related information through joins.

---

## Main Features

### Flight Operations
- Manage flights
- View flight schedules
- Track flight statuses
- Manage airlines, aircraft, airports, terminals, and gates

### Passenger Management
- Add and manage passenger records
- Assign passengers to flights
- View seat numbers and contact information

### Booking and Ticketing
- Create and manage bookings
- Link passengers to flights
- Store and manage ticket details

### Baggage, Check-In, and Boarding
- Track baggage records
- Record check-in status
- Update boarding status and boarding groups

### Crew Management
- Add crew members
- Assign crew members to flights
- Manage flight personnel records

### Payment Management
- Record payment amount
- Track payment status
- Store payment method details

### Reports and SQL Demonstration
- Flight reports
- Passenger reports
- Payment reports
- SQL query demonstrations for school requirements

---

## SQL Concepts Demonstrated

This project also demonstrates the SQL topics discussed in class.

| Category | SQL Topics |
|---|---|
| Data Definition | `CREATE DATABASE`, `CREATE TABLE` |
| Data Manipulation | `INSERT`, `SELECT`, `UPDATE`, `DELETE` |
| Filtering | `WHERE`, `LIKE`, `IN`, `NOT IN`, `BETWEEN` |
| Sorting | `ORDER BY`, `LIMIT` |
| Aggregation | `COUNT`, `SUM`, `AVG`, `MIN`, `MAX` |
| Grouping | `GROUP BY`, `HAVING` |
| Relationships | `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN` |
| Subqueries | Scalar and multi-row subqueries |
| Transactions | `COMMIT`, `ROLLBACK`, `SAVEPOINT` |

These were included not only in the SQL file but also reflected in how the system works.

---

## Architecture Overview

Flight Management System follows a **full-stack structure**:

```text
Frontend → Backend API → Database

```

### How the Architecture Works

The system is divided into three main layers:

**Frontend — User Interface**

Built with React, TypeScript, and Tailwind CSS. This is where users interact with the system, view flight information, manage records, and access reports.

**Backend — Application Logic**

Built with Express.js, TypeScript, and Prisma. The backend receives requests from the frontend, validates information, performs database operations, and returns the results through REST APIs.

**Database — Data Storage**

MySQL serves as the main relational database. It stores the 15 interconnected tables and maintains data integrity through primary keys, foreign keys, and database constraints.

### Example Workflow

When a passenger makes a reservation:

1. The frontend collects the passenger and booking information.
2. The backend receives and validates the request.
3. Prisma communicates with the MySQL database.
4. The database stores the booking with the appropriate foreign-key references.
5. The backend returns the result to the frontend.
6. The application displays the updated booking information.

This demonstrates how frontend and backend integration allows users to interact with a relational database without manually executing SQL commands.

---

## Project Structure

```text
FLIGHT_MANAGEMENT_SYSTEM/
├── assets/
│   ├── r4-dash-light-collapsed-banner.png
│   ├── r4-dash-light-collapsed.png
│   ├── r4-dash-dark.png
│   └── r4-flights-dark.png
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── hooks/
│   └── App.tsx
│
├── server/
│   └── rules.test.ts
├── server.ts
│
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   └── src/
│       └── server.ts
│
├── database/
│   └── flight_management_system.sql
│
├── package.json
└── README.md
```

The project includes a React frontend, an Express API, a MySQL-compatible Prisma backend, and an integrated SQLite preview runtime.

---

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js and npm
- MySQL 8.0
- MySQL Workbench or another MySQL client

### 1. Set Up the Database

Import the provided MySQL schema and sample records:

```bash
mysql -u root -p < database/flight_management_system.sql
```

This creates the `flight_management_system` database with its 15 tables and 120 initial sample records.

> **Note:** The database initialization file should contain the table definitions and seed records. SQL exam exercises containing UPDATE, DELETE, or COMMIT statements should be run separately to avoid unintentionally modifying the initial sample data.

### 2. Configure the Backend

Create a `.env` file inside the `backend` directory:

```env
DATABASE_URL="mysql://root:your_password@localhost:3306/flight_management_system"
PORT=4000
```

Replace `your_password` with your actual MySQL password.

Do not commit your `.env` file or database credentials to GitHub.

### 3. Install and Start the Backend

```bash
cd backend
npm install
npx prisma generate
npm run dev
```

The backend uses Express.js and Prisma to communicate with the MySQL database.

### 4. Start the Application Preview

Open another terminal at the project root:

```bash
npm install
npm run dev
```

The root development command runs the integrated preview server using SQLite on port `3000`.

> **Important:** The integrated preview and the MySQL backend are separate runtimes. Starting the root preview command does not automatically switch the application to the MySQL backend.

---

## Database Environments

Flight Management System supports two database environments for development and academic demonstrations.

| Environment | Database | Description |
|---|---|---|
| Primary Backend | MySQL 8.0 | Original relational database using Prisma |
| Integrated Preview | SQLite | Embedded database used for the hosted application preview |

### MySQL Implementation

MySQL is the primary database technology for the Database Management System subject project.

The original schema contains 15 interconnected tables and uses primary and foreign keys to maintain relationships between records.

Prisma preserves the original SQL table and column names using `@map` and `@@map`.

### SQLite Preview

The hosted preview environment does not provide a running MySQL server.

To support application demonstrations, the integrated Express runtime uses SQLite through Node.js's built-in `node:sqlite` module.

The preview mirrors the original database structure, including its 15 tables, relational constraints, and 120 sample records.

Foreign-key enforcement is enabled using:

```sql
PRAGMA foreign_keys = ON;
```

SQLite serves as a preview alternative and does not replace the project's original MySQL schema.

---

## Data Integrity and Business Rules

The application includes database constraints and backend rules to maintain consistent records.

### Foreign-Key Integrity

Related records must reference valid entries in their corresponding tables.

For example, a booking cannot reference a passenger or flight that does not exist.

### Restricted Deletion

Foreign-key restrictions prevent records from being deleted when they are still referenced by related records.

This helps preserve relationships between passengers, flights, bookings, and other entities.

### Check-In Before Boarding

A passenger cannot be marked as `Boarded` unless their corresponding check-in record has a `Completed` status.

This demonstrates how application logic can enforce operational rules using stored database information.

### Transactions

The project includes SQL transaction demonstrations using:

```sql
START TRANSACTION;
SAVEPOINT;
ROLLBACK;
COMMIT;
```

These demonstrate how database changes can be saved or reversed.

Transaction exercises are intended to run in isolation to avoid unintentionally modifying important sample records.

---

## Testing and Verification

The project includes basic verification commands for application logic and frontend compilation.

| Command | Purpose |
|---|---|
| `npm run test` | Runs the Node.js unit tests |
| `npm run lint` | Runs TypeScript type checking |
| `npm run build` | Builds the production Vite application |

Run the commands from the project root:

```bash
npm run test
npm run lint
npm run build
```

The unit tests include application rules defined in `server/rules.test.ts`.

---

## Academic Scope and Limitations

Flight Management System was developed exclusively as a school project for the **Database Management System** subject.

The primary objectives are to demonstrate:

- Relational database design
- Primary-key and foreign-key relationships
- SQL data manipulation and retrieval
- SQL joins, grouping, aggregation, and subqueries
- Database transactions
- Frontend and backend integration
- Practical application of database management concepts

The system uses fictional flight, passenger, booking, and payment records for educational demonstrations.

Flight Management System is not affiliated with any airline or aviation organization and is not intended for actual airline operations.

Authentication, role-based authorization, real payment processing, and production security hardening are outside the current project scope.

The application should not be publicly deployed as an operational airline system without these additional controls.

---

## Project Team

| Role | Name |
|---|---|
| Tech Lead | AJ Rienze Josol |
| Quality Assurance | Kate Lorene Obena |
| Project Assistance | Rhassel Rivera |

**Program:** Bachelor of Science in Information Systems — Third Year  
**Institution:** NCBIII  
**Subject:** Database Management System  
**Subject Instructor:** Ms. Rigelyn Pacto

---

## Acknowledgment

We would like to express our appreciation to **Ms. Rigelyn Pacto**, our Database Management System instructor, for the lessons and guidance that helped us understand relational database design, SQL operations, and database management concepts.

We also acknowledge the assistance of **Rhassel Rivera** in the development of this academic project.

Through Flight Management System, we were able to apply our classroom learning by connecting a relational database to a functional frontend and backend application.

---

*Developed for academic purposes. Designed to turn database concepts into practical implementation.*
