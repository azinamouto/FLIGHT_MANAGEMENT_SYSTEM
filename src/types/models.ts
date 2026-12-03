export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
  error?: {
    message: string;
    details?: unknown;
  };
}

export interface Airport {
  airport_id: number;
  airport_code: string;
  airport_name: string;
  city: string;
  country: string;
}

export interface Airline {
  airline_id: number;
  airline_code: string;
  airline_name: string;
  country: string;
  contact_email: string;
}

export interface Aircraft {
  aircraft_id: number;
  airline_id: number;
  registration_no: string;
  model: string;
  manufacturer: string;
  capacity: number;
  aircraft_status: string;
  airline_name?: string;
  airline_code?: string;
}

export interface Terminal {
  terminal_id: number;
  airport_id: number;
  terminal_name: string;
  terminal_type: string;
  airport_code?: string;
  airport_name?: string;
  city?: string;
}

export interface Gate {
  gate_id: number;
  terminal_id: number;
  gate_number: string;
  gate_status: string;
  terminal_name?: string;
  airport_code?: string;
  airport_name?: string;
}

export interface Flight {
  flight_id: number;
  flight_number: string;
  airline_id: number;
  aircraft_id: number;
  departure_airport_id: number;
  destination_airport_id: number;
  gate_id: number;
  flight_date: string;
  departure_time: string;
  arrival_time: string;
  flight_status: string;
  airline_code?: string;
  airline_name?: string;
  registration_no?: string;
  aircraft_model?: string;
  departure_code?: string;
  departure_airport_name?: string;
  departure_city?: string;
  destination_code?: string;
  destination_airport_name?: string;
  destination_city?: string;
  gate_number?: string;
  terminal_name?: string;
}

export interface Passenger {
  passenger_id: number;
  first_name: string;
  last_name: string;
  contact_number: string;
  email: string;
  passport_no: string;
  flight_id: number;
  seat_number: string;
  flight_number?: string;
  flight_date?: string;
  departure_time?: string;
  flight_status?: string;
  departure_code?: string;
  destination_code?: string;
}

export interface Booking {
  booking_id: number;
  passenger_id: number;
  flight_id: number;
  booking_reference: string;
  booking_date: string;
  booking_status: string;
  first_name?: string;
  last_name?: string;
  passenger_name?: string;
  seat_number?: string;
  flight_number?: string;
  flight_date?: string;
  departure_time?: string;
  departure_code?: string;
  destination_code?: string;
}

export interface Ticket {
  ticket_id: number;
  booking_id: number;
  ticket_number: string;
  ticket_class: string;
  fare_amount: number;
  issued_date: string;
  ticket_status: string;
  booking_reference?: string;
  passenger_name?: string;
  flight_number?: string;
}

export interface Baggage {
  baggage_id: number;
  passenger_id: number;
  flight_id: number;
  tag_number: string;
  weight_kg: number;
  baggage_type: string;
  baggage_status: string;
  passenger_name?: string;
  seat_number?: string;
  flight_number?: string;
}

export interface CheckIn {
  checkin_id: number;
  passenger_id: number;
  flight_id: number;
  checkin_time: string;
  checkin_method: string;
  checkin_status: string;
  passenger_name?: string;
  seat_number?: string;
  flight_number?: string;
}

export interface Boarding {
  boarding_id: number;
  passenger_id: number;
  flight_id: number;
  gate_id: number;
  boarding_group: string;
  boarding_time: string;
  boarding_status: string;
  passenger_name?: string;
  seat_number?: string;
  flight_number?: string;
  gate_number?: string;
  checkin_status?: string | null;
}

export interface Crew {
  crew_id: number;
  first_name: string;
  last_name: string;
  crew_role: string;
  license_number: string;
  contact_number: string;
  crew_status: string;
}

export interface FlightCrew {
  flight_crew_id: number;
  flight_id: number;
  crew_id: number;
  assigned_role: string;
  shift_date: string;
  flight_number?: string;
  flight_date?: string;
  departure_time?: string;
  departure_code?: string;
  destination_code?: string;
  crew_name?: string;
  crew_role?: string;
  license_number?: string;
}

export interface Payment {
  payment_id: number;
  booking_id: number;
  amount: number;
  payment_method: string;
  payment_date: string;
  payment_status: string;
  booking_reference?: string;
  passenger_name?: string;
  flight_number?: string;
}

export interface PaymentSummary {
  count: number;
  totalAmount: number;
  averageAmount: number;
  highestAmount: number;
  lowestAmount: number;
}

export interface DashboardData {
  metrics: {
    totalFlights: number;
    totalPassengers: number;
    confirmedBookings: number;
    totalPaymentAmount: number;
    scheduledFlights: number;
    delayedFlights: number;
    cancelledFlights: number;
  };
  statusBreakdown: { status: string; count: number }[];
  recentBookings: {
    booking_id: number;
    booking_reference: string;
    booking_date: string;
    booking_status: string;
    passenger_name: string;
    flight_number: string;
  }[];
  upcomingFlights: {
    flight_id: number;
    flight_number: string;
    flight_date: string;
    departure_time: string;
    arrival_time: string;
    flight_status: string;
    airline_name: string;
    departure_code: string;
    departure_city: string;
    destination_code: string;
    destination_city: string;
    gate_number: string;
  }[];
}
