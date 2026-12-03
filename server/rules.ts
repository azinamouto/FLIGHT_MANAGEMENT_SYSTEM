import { z } from 'zod';

export const FLIGHT_STATUSES = [
  'Scheduled',
  'Boarding',
  'Delayed',
  'Departed',
  'In Flight',
  'Arrived',
  'Cancelled',
] as const;

export const BOOKING_STATUSES = ['Confirmed', 'Pending', 'Cancelled'] as const;
export const TICKET_CLASSES = ['Economy', 'Premium Economy', 'Business', 'First'] as const;
export const TICKET_STATUSES = ['Issued', 'Used', 'Void', 'Refunded'] as const;
export const PAYMENT_METHODS = ['Credit Card', 'Debit Card', 'Bank Transfer', 'GCash', 'Cash'] as const;
export const PAYMENT_STATUSES = ['Paid', 'Pending', 'Failed', 'Refunded'] as const;
export const BAGGAGE_TYPES = ['Checked', 'Carry-On', 'Oversized'] as const;
export const BAGGAGE_STATUSES = ['Checked', 'In Transit', 'Loaded', 'Claimed', 'Delayed'] as const;
export const CHECKIN_METHODS = ['Online', 'Counter', 'Kiosk'] as const;
export const CHECKIN_STATUSES = ['Pending', 'Completed', 'Cancelled'] as const;
export const BOARDING_STATUSES = ['Not Boarded', 'Boarded', 'Denied'] as const;
export const AIRCRAFT_STATUSES = ['Active', 'Maintenance', 'Retired'] as const;
export const GATE_STATUSES = ['Available', 'Occupied', 'Maintenance', 'Closed'] as const;
export const CREW_ROLES = ['Captain', 'First Officer', 'Purser', 'Flight Attendant'] as const;
export const CREW_STATUSES = ['Active', 'On Leave', 'Inactive'] as const;

const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');

const timeStringSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, 'Time must use HH:MM format');

const dateTimeStringSchema = z
  .string()
  .trim()
  .min(4, 'Date/time value is required')
  .max(30);

export const airportSchema = z.object({
  airport_code: z.string().trim().min(2).max(10).toUpperCase(),
  airport_name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
});

export const airlineSchema = z.object({
  airline_code: z.string().trim().min(2).max(10).toUpperCase(),
  airline_name: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  contact_email: z.string().trim().email('Invalid email address').max(120),
});

export const aircraftSchema = z.object({
  airline_id: z.coerce.number().int().positive(),
  registration_no: z.string().trim().min(2).max(30).toUpperCase(),
  model: z.string().trim().min(2).max(80),
  manufacturer: z.string().trim().min(2).max(80),
  capacity: z.coerce.number().int().min(1).max(900),
  aircraft_status: z.enum(AIRCRAFT_STATUSES),
});

export const terminalSchema = z.object({
  airport_id: z.coerce.number().int().positive(),
  terminal_name: z.string().trim().min(1).max(50),
  terminal_type: z.string().trim().min(2).max(30),
});

export const gateSchema = z.object({
  terminal_id: z.coerce.number().int().positive(),
  gate_number: z.string().trim().min(1).max(20).toUpperCase(),
  gate_status: z.enum(GATE_STATUSES),
});

export const flightSchema = z
  .object({
    flight_number: z.string().trim().min(2).max(20).toUpperCase(),
    airline_id: z.coerce.number().int().positive(),
    aircraft_id: z.coerce.number().int().positive(),
    departure_airport_id: z.coerce.number().int().positive(),
    destination_airport_id: z.coerce.number().int().positive(),
    gate_id: z.coerce.number().int().positive(),
    flight_date: dateStringSchema,
    departure_time: timeStringSchema,
    arrival_time: timeStringSchema,
    flight_status: z.enum(FLIGHT_STATUSES),
  })
  .refine((d) => d.departure_airport_id !== d.destination_airport_id, {
    message: 'Departure airport and destination airport cannot be the same.',
    path: ['destination_airport_id'],
  });

export const flightStatusPatchSchema = z.object({
  flight_status: z.enum(FLIGHT_STATUSES),
});

export const passengerSchema = z.object({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  contact_number: z.string().trim().min(5).max(30),
  email: z.string().trim().email('Valid email required').max(120),
  passport_no: z.string().trim().min(3).max(30).toUpperCase(),
  flight_id: z.coerce.number().int().positive(),
  seat_number: z.string().trim().min(2).max(15).toUpperCase(),
});

export const bookingSchema = z.object({
  passenger_id: z.coerce.number().int().positive(),
  flight_id: z.coerce.number().int().positive(),
  booking_reference: z.string().trim().min(3).max(20).toUpperCase(),
  booking_date: dateStringSchema,
  booking_status: z.enum(BOOKING_STATUSES),
});

export const bookingStatusPatchSchema = z.object({
  booking_status: z.enum(BOOKING_STATUSES),
});

export const ticketSchema = z.object({
  booking_id: z.coerce.number().int().positive(),
  ticket_number: z.string().trim().min(3).max(30).toUpperCase(),
  ticket_class: z.enum(TICKET_CLASSES),
  fare_amount: z.coerce.number().int().min(0),
  issued_date: dateStringSchema,
  ticket_status: z.enum(TICKET_STATUSES),
});

export const ticketStatusPatchSchema = z.object({
  ticket_status: z.enum(TICKET_STATUSES),
});

export const baggageSchema = z.object({
  passenger_id: z.coerce.number().int().positive(),
  flight_id: z.coerce.number().int().positive(),
  tag_number: z.string().trim().min(3).max(30).toUpperCase(),
  weight_kg: z.coerce.number().int().min(1).max(150),
  baggage_type: z.enum(BAGGAGE_TYPES),
  baggage_status: z.enum(BAGGAGE_STATUSES),
});

export const baggageStatusPatchSchema = z.object({
  baggage_status: z.enum(BAGGAGE_STATUSES),
});

export const checkInSchema = z.object({
  passenger_id: z.coerce.number().int().positive(),
  flight_id: z.coerce.number().int().positive(),
  checkin_time: dateTimeStringSchema,
  checkin_method: z.enum(CHECKIN_METHODS),
  checkin_status: z.enum(CHECKIN_STATUSES),
});

export const checkInStatusPatchSchema = z.object({
  checkin_status: z.enum(CHECKIN_STATUSES),
});

export const boardingSchema = z.object({
  passenger_id: z.coerce.number().int().positive(),
  flight_id: z.coerce.number().int().positive(),
  gate_id: z.coerce.number().int().positive(),
  boarding_group: z.string().trim().min(1).max(20),
  boarding_time: dateTimeStringSchema,
  boarding_status: z.enum(BOARDING_STATUSES),
});

export const boardingPatchSchema = z.object({
  boarding_status: z.enum(BOARDING_STATUSES).optional(),
  boarding_group: z.string().trim().min(1).max(20).optional(),
});

export const crewSchema = z.object({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  crew_role: z.enum(CREW_ROLES),
  license_number: z.string().trim().min(3).max(40).toUpperCase(),
  contact_number: z.string().trim().min(5).max(30),
  crew_status: z.enum(CREW_STATUSES),
});

export const flightCrewSchema = z.object({
  flight_id: z.coerce.number().int().positive(),
  crew_id: z.coerce.number().int().positive(),
  assigned_role: z.string().trim().min(2).max(40),
  shift_date: dateStringSchema,
});

export const paymentSchema = z.object({
  booking_id: z.coerce.number().int().positive(),
  amount: z.coerce.number().int().positive('Amount must be a positive whole number'),
  payment_method: z.enum(PAYMENT_METHODS),
  payment_date: dateStringSchema,
  payment_status: z.enum(PAYMENT_STATUSES),
});

export const paymentStatusPatchSchema = z.object({
  payment_status: z.enum(PAYMENT_STATUSES),
});

export function canMarkBoarded(checkInStatus: string | null | undefined): boolean {
  return checkInStatus === 'Completed';
}

export function validateFlightAirports(
  departureAirportId: number,
  destinationAirportId: number,
): { valid: boolean; message?: string } {
  if (departureAirportId === destinationAirportId) {
    return {
      valid: false,
      message: 'Departure airport and destination airport cannot be the same.',
    };
  }
  return { valid: true };
}

export interface PaymentSummary {
  count: number;
  totalAmount: number;
  averageAmount: number;
  highestAmount: number;
  lowestAmount: number;
}

export function computePaymentStats(amounts: number[]): PaymentSummary {
  if (amounts.length === 0) {
    return {
      count: 0,
      totalAmount: 0,
      averageAmount: 0,
      highestAmount: 0,
      lowestAmount: 0,
    };
  }

  let total = 0;
  let highest = amounts[0];
  let lowest = amounts[0];

  for (const amt of amounts) {
    total += amt;
    if (amt > highest) highest = amt;
    if (amt < lowest) lowest = amt;
  }

  return {
    count: amounts.length,
    totalAmount: total,
    averageAmount: Math.round(total / amounts.length),
    highestAmount: highest,
    lowestAmount: lowest,
  };
}

export function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function isForeignKeyConstraintError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string } | null)?.code;
  return (
    code === 'P2003' ||
    code === 'ER_ROW_IS_REFERENCED_2' ||
    code === 'ER_NO_REFERENCED_ROW_2' ||
    message.includes('FOREIGN KEY constraint failed')
  );
}

export function isUniqueConstraintError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string } | null)?.code;
  return (
    code === 'P2002' ||
    code === 'ER_DUP_ENTRY' ||
    message.includes('UNIQUE constraint failed')
  );
}
