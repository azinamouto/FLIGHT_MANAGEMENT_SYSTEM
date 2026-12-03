USE flight_management_system;

CREATE TABLE Airport (
    AirportID INT PRIMARY KEY,
    AirportCode VARCHAR(10) NOT NULL,mag 
    AirportName VARCHAR(100) NOT NULL,
    City VARCHAR(60) NOT NULL
);

CREATE TABLE Airline (
    AirlineID INT PRIMARY KEY,
    AirlineName VARCHAR(80) NOT NULL,
    AirlineCode VARCHAR(10) NOT NULL,
    ContactNumber VARCHAR(20)
);

CREATE TABLE Aircraft (
    AircraftID INT PRIMARY KEY,
    AirlineID INT NOT NULL,
    Model VARCHAR(60) NOT NULL,
    Capacity INT NOT NULL,
    AircraftStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (AirlineID) REFERENCES Airline(AirlineID)
);

CREATE TABLE Terminal (
    TerminalID INT PRIMARY KEY,
    AirportID INT NOT NULL,
    TerminalName VARCHAR(50) NOT NULL,
    TerminalStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (AirportID) REFERENCES Airport(AirportID)
);

CREATE TABLE Gate (
    GateID INT PRIMARY KEY,
    TerminalID INT NOT NULL,
    GateNumber VARCHAR(10) NOT NULL,
    GateStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (TerminalID) REFERENCES Terminal(TerminalID)
);

CREATE TABLE FlightTable (
    FlightID INT PRIMARY KEY,
    FlightNumber VARCHAR(15) NOT NULL,
    AirlineID INT NOT NULL,
    AircraftID INT NOT NULL,
    DepartureAirportID INT NOT NULL,
    DestinationAirportID INT NOT NULL,
    GateID INT NOT NULL,
    FlightDate VARCHAR(15) NOT NULL,
    DepartureTime VARCHAR(10) NOT NULL,
    FlightStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (AirlineID) REFERENCES Airline(AirlineID),
    FOREIGN KEY (AircraftID) REFERENCES Aircraft(AircraftID),
    FOREIGN KEY (DepartureAirportID) REFERENCES Airport(AirportID),
    FOREIGN KEY (DestinationAirportID) REFERENCES Airport(AirportID),
    FOREIGN KEY (GateID) REFERENCES Gate(GateID)
);

CREATE TABLE PassengerTable (
    PassengerID INT PRIMARY KEY,
    FlightID INT NOT NULL,
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    ContactNumber VARCHAR(20),
    SeatNumber VARCHAR(10) NOT NULL,
    FOREIGN KEY (FlightID) REFERENCES FlightTable(FlightID)
);

CREATE TABLE Booking (
    BookingID INT PRIMARY KEY,
    PassengerID INT NOT NULL,
    FlightID INT NOT NULL,
    BookingDate VARCHAR(15) NOT NULL,
    BookingStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (PassengerID) REFERENCES PassengerTable(PassengerID),
    FOREIGN KEY (FlightID) REFERENCES FlightTable(FlightID)
);

CREATE TABLE Ticket (
    TicketID INT PRIMARY KEY,
    BookingID INT NOT NULL,
    TicketNumber VARCHAR(30) NOT NULL,
    TicketClass VARCHAR(20) NOT NULL,
    TicketStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (BookingID) REFERENCES Booking(BookingID)
);

CREATE TABLE Baggage (
    BaggageID INT PRIMARY KEY,
    PassengerID INT NOT NULL,
    TicketID INT NOT NULL,
    WeightKG INT NOT NULL,
    BaggageStatus VARCHAR(20),
    FOREIGN KEY (PassengerID) REFERENCES PassengerTable(PassengerID),
    FOREIGN KEY (TicketID) REFERENCES Ticket(TicketID)
);

CREATE TABLE CheckIn (
    CheckInID INT PRIMARY KEY,
    PassengerID INT NOT NULL,
    FlightID INT NOT NULL,
    CheckInTime VARCHAR(10),
    CheckInStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (PassengerID) REFERENCES PassengerTable(PassengerID),
    FOREIGN KEY (FlightID) REFERENCES FlightTable(FlightID)
);

CREATE TABLE BoardingTable (
    BoardingID INT PRIMARY KEY,
    PassengerID INT NOT NULL,
    CheckInStatus VARCHAR(20) NOT NULL,
    BoardingStatus VARCHAR(20) NOT NULL,
    BoardingGroup VARCHAR(10),
    FOREIGN KEY (PassengerID) REFERENCES PassengerTable(PassengerID)
);

CREATE TABLE Crew (
    CrewID INT PRIMARY KEY,
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    CrewRole VARCHAR(30) NOT NULL,
    ContactNumber VARCHAR(20)
);

CREATE TABLE FlightCrew (
    FlightCrewID INT PRIMARY KEY,
    FlightID INT NOT NULL,
    CrewID INT NOT NULL,
    DutyStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (FlightID) REFERENCES FlightTable(FlightID),
    FOREIGN KEY (CrewID) REFERENCES Crew(CrewID)
);

CREATE TABLE Payment (
    PaymentID INT PRIMARY KEY,
    BookingID INT NOT NULL,
    Amount INT NOT NULL,
    PaymentMethod VARCHAR(20) NOT NULL,
    PaymentStatus VARCHAR(20) NOT NULL,
    FOREIGN KEY (BookingID) REFERENCES Booking(BookingID)
);

INSERT INTO Airport (AirportID, AirportCode, AirportName, City) VALUES
    (1, 'MNL', 'Ninoy Aquino International Airport', 'Manila'),
    (2, 'CEB', 'Mactan-Cebu International Airport', 'Lapu-Lapu'),
    (3, 'TAG', 'Bohol-Panglao International Airport', 'Panglao'),
    (4, 'DVO', 'Francisco Bangoy International Airport', 'Davao'),
    (5, 'ILO', 'Iloilo International Airport', 'Cabatuan'),
    (6, 'CRK', 'Clark International Airport', 'Mabalacat'),
    (7, 'PPS', 'Puerto Princesa International Airport', 'Puerto Princesa'),
    (8, 'BCD', 'Bacolod-Silay Airport', 'Silay');


INSERT INTO Airline (AirlineID, AirlineName, AirlineCode, ContactNumber) VALUES
    (1, 'Philippine Airlines', 'PR', '0285558888'),
    (2, 'Cebu Pacific', '5J', '0287020888'),
    (3, 'AirAsia Philippines', 'Z2', '0287222742'),
    (4, 'PAL Express', '2P', NULL),
    (5, 'Sunlight Air', '2R', NULL),
    (6, 'Royal Air', 'RW', NULL),
    (7, 'AirSWIFT', 'T6', NULL),
    (8, 'SkyJet', 'M8', NULL);


INSERT INTO Aircraft (AircraftID, AirlineID, Model, Capacity, AircraftStatus) VALUES
    (1, 1, 'Airbus A321', 220, 'Active'),
    (2, 2, 'Airbus A320', 180, 'Active'),
    (3, 3, 'Airbus A320', 180, 'Active'),
    (4, 4, 'De Havilland Dash 8', 86, 'Active'),
    (5, 5, 'ATR 72', 72, 'Active'),
    (6, 6, 'Airbus A319', 150, 'Maintenance'),
    (7, 7, 'ATR 42', 48, 'Active'),
    (8, 8, 'BAe 146', 90, 'Active');


INSERT INTO Terminal (TerminalID, AirportID, TerminalName, TerminalStatus) VALUES
    (1, 1, 'Terminal 1', 'Open'),
    (2, 1, 'Terminal 2', 'Open'),
    (3, 2, 'Terminal 1', 'Open'),
    (4, 3, 'Main Terminal', 'Open'),
    (5, 4, 'Main Terminal', 'Open'),
    (6, 5, 'Main Terminal', 'Open'),
    (7, 6, 'Main Terminal', 'Open'),
    (8, 7, 'Main Terminal', 'Open');


INSERT INTO Gate (GateID, TerminalID, GateNumber, GateStatus) VALUES
    (1, 1, 'A1', 'Open'),
    (2, 2, 'B2', 'Open'),
    (3, 3, 'C3', 'Open'),
    (4, 4, 'D4', 'Open'),
    (5, 5, 'E5', 'Open'),
    (6, 6, 'F6', 'Closed'),
    (7, 7, 'G7', 'Open'),
    (8, 8, 'H8', 'Open');


INSERT INTO FlightTable (FlightID, FlightNumber, AirlineID, AircraftID, DepartureAirportID, DestinationAirportID, GateID, FlightDate, DepartureTime, FlightStatus) VALUES
    (1, 'PR101', 1, 1, 1, 2, 1, '2026-12-01', '08:00', 'Scheduled'),
    (2, '5J202', 2, 2, 2, 3, 3, '2026-12-01', '09:30', 'Scheduled'),
    (3, 'Z2303', 3, 3, 1, 4, 2, '2026-12-02', '10:15', 'Delayed'),
    (4, '2P404', 4, 4, 3, 1, 4, '2026-12-02', '12:45', 'Scheduled'),
    (5, '2R505', 5, 5, 2, 5, 3, '2026-12-03', '14:00', 'Scheduled'),
    (6, 'RW606', 6, 6, 4, 6, 5, '2026-12-03', '15:20', 'Cancelled'),
    (7, 'T6707', 7, 7, 6, 7, 7, '2026-12-04', '17:10', 'Scheduled'),
    (8, 'M8808', 8, 8, 7, 8, 8, '2026-12-04', '19:00', 'Delayed');


INSERT INTO PassengerTable (PassengerID, FlightID, FirstName, LastName, ContactNumber, SeatNumber) VALUES
    (1, 1, 'Zeb', 'Mallari', '09170000001', '12A'),
    (2, 2, 'Mark', 'Mallari', '09170000002', '14B'),
    (3, 3, 'Keith', 'Sarno', '09170000003', '16C'),
    (4, 4, 'Kit', 'Aybi', '09170000004', '18D'),
    (5, 5, 'Mia', 'Dela Cruz', '09170000005', '20A'),
    (6, 6, 'Paul', 'Ramos', NULL, '22B'),
    (7, 7, 'Kate', 'Lopez', '09170000007', '24C'),
    (8, 8, 'Alex', 'Flores', NULL, '26D');


INSERT INTO Booking (BookingID, PassengerID, FlightID, BookingDate, BookingStatus) VALUES
    (1, 1, 1, '2026-11-20', 'Confirmed'),
    (2, 2, 2, '2026-11-20', 'Confirmed'),
    (3, 3, 3, '2026-11-21', 'Confirmed'),
    (4, 4, 4, '2026-11-21', 'Confirmed'),
    (5, 5, 5, '2026-11-22', 'Confirmed'),
    (6, 6, 6, '2026-11-22', 'Cancelled'),
    (7, 7, 7, '2026-11-23', 'Confirmed'),
    (8, 8, 8, '2026-11-23', 'Pending');

INSERT INTO Ticket (TicketID, BookingID, TicketNumber, TicketClass, TicketStatus) VALUES
    (1, 1, 'TKT-0001', 'Economy', 'Valid'),
    (2, 2, 'TKT-0002', 'Economy', 'Valid'),
    (3, 3, 'TKT-0003', 'Business', 'Valid'),
    (4, 4, 'TKT-0004', 'Economy', 'Valid'),
    (5, 5, 'TKT-0005', 'Economy', 'Valid'),
    (6, 6, 'TKT-0006', 'Business', 'Cancelled'),
    (7, 7, 'TKT-0007', 'Economy', 'Valid'),
    (8, 8, 'TKT-0008', 'Economy', 'Pending');


INSERT INTO Baggage (BaggageID, PassengerID, TicketID, WeightKG, BaggageStatus) VALUES
    (1, 1, 1, 10, 'Loaded'),
    (2, 2, 2, 14, 'Checked'),
    (3, 3, 3, 18, 'Loaded'),
    (4, 4, 4, 7, 'Checked'),
    (5, 5, 5, 20, 'Loaded'),
    (6, 6, 6, 12, 'Held'),
    (7, 7, 7, 9, NULL),
    (8, 8, 8, 16, NULL);


INSERT INTO CheckIn (CheckInID, PassengerID, FlightID, CheckInTime, CheckInStatus) VALUES
    (1, 1, 1, '06:00', 'Completed'),
    (2, 2, 2, '07:15', 'Completed'),
    (3, 3, 3, '08:10', 'Completed'),
    (4, 4, 4, '10:30', 'Completed'),
    (5, 5, 5, '12:00', 'Completed'),
    (6, 6, 6, NULL, 'Pending'),
    (7, 7, 7, '15:00', 'Completed'),
    (8, 8, 8, NULL, 'Pending');


INSERT INTO BoardingTable (BoardingID, PassengerID, CheckInStatus, BoardingStatus, BoardingGroup) VALUES
    (1, 1, 'Completed', 'Boarded', 'A'),
    (2, 2, 'Completed', 'Boarded', 'A'),
    (3, 3, 'Completed', 'Waiting', 'B'),
    (4, 4, 'Completed', 'Boarded', 'B'),
    (5, 5, 'Completed', 'Waiting', 'C'),
    (6, 6, 'Pending', 'Not Allowed', NULL),
    (7, 7, 'Completed', 'Waiting', 'C'),
    (8, 8, 'Pending', 'Not Allowed', NULL);


INSERT INTO Crew (CrewID, FirstName, LastName, CrewRole, ContactNumber) VALUES
    (1, 'Carlo', 'Mendoza', 'Pilot', '09181110001'),
    (2, 'Erika', 'Torres', 'Co-Pilot', '09181110002'),
    (3, 'Nina', 'Bautista', 'Cabin Crew', '09181110003'),
    (4, 'Jose', 'Aquino', 'Pilot', '09181110004'),
    (5, 'Rica', 'Navarro', 'Cabin Crew', '09181110005'),
    (6, 'Ben', 'Lim', 'Co-Pilot', NULL),
    (7, 'Sofia', 'Tan', 'Cabin Crew', '09181110007'),
    (8, 'Leo', 'Villanueva', 'Pilot', NULL);


INSERT INTO FlightCrew (FlightCrewID, FlightID, CrewID, DutyStatus) VALUES
    (1, 1, 1, 'Assigned'),
    (2, 1, 2, 'Assigned'),
    (3, 2, 3, 'Assigned'),
    (4, 3, 4, 'Assigned'),
    (5, 4, 5, 'Assigned'),
    (6, 5, 6, 'Assigned'),
    (7, 7, 7, 'Assigned'),
    (8, 8, 8, 'Assigned');

INSERT INTO Payment (PaymentID, BookingID, Amount, PaymentMethod, PaymentStatus) VALUES
    (1, 1, 3500, 'Card', 'Paid'),
    (2, 2, 2800, 'GCash', 'Paid'),
    (3, 3, 5200, 'Card', 'Paid'),
    (4, 4, 3100, 'Cash', 'Paid'),
    (5, 5, 2900, 'GCash', 'Paid'),
    (6, 6, 4500, 'Card', 'Refunded'),
    (7, 7, 3300, 'Cash', 'Paid'),
    (8, 8, 4100, 'GCash', 'Pending');

