import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canMarkBoarded,
  computePaymentStats,
  flightSchema,
  isForeignKeyConstraintError,
  isUniqueConstraintError,
  parsePositiveIntId,
  paymentSchema,
  validateFlightAirports,
} from './rules';

test('canMarkBoarded only permits passengers with Completed check-in', () => {
  assert.equal(canMarkBoarded('Completed'), true);
  assert.equal(canMarkBoarded('Pending'), false);
  assert.equal(canMarkBoarded('Cancelled'), false);
  assert.equal(canMarkBoarded(null), false);
  assert.equal(canMarkBoarded(undefined), false);
});

test('validateFlightAirports rejects identical departure and destination airports', () => {
  const invalid = validateFlightAirports(1, 1);
  assert.equal(invalid.valid, false);
  const valid = validateFlightAirports(1, 5);
  assert.equal(valid.valid, true);
});

test('flightSchema enforces distinct airports and valid VARCHAR date/time formats', () => {
  const sameAirport = flightSchema.safeParse({
    flight_number: 'PR999',
    airline_id: 1,
    aircraft_id: 1,
    departure_airport_id: 2,
    destination_airport_id: 2,
    gate_id: 1,
    flight_date: '2026-12-05',
    departure_time: '08:00',
    arrival_time: '10:00',
    flight_status: 'Scheduled',
  });
  assert.equal(sameAirport.success, false);

  const badDate = flightSchema.safeParse({
    flight_number: 'PR999',
    airline_id: 1,
    aircraft_id: 1,
    departure_airport_id: 1,
    destination_airport_id: 2,
    gate_id: 1,
    flight_date: '12/05/2026',
    departure_time: '08:00',
    arrival_time: '10:00',
    flight_status: 'Scheduled',
  });
  assert.equal(badDate.success, false);

  const ok = flightSchema.safeParse({
    flight_number: 'pr999',
    airline_id: 1,
    aircraft_id: 1,
    departure_airport_id: 1,
    destination_airport_id: 2,
    gate_id: 1,
    flight_date: '2026-12-05',
    departure_time: '08:00',
    arrival_time: '10:00',
    flight_status: 'Scheduled',
  });
  assert.equal(ok.success, true);
  if (ok.success) {
    assert.equal(ok.data.flight_number, 'PR999');
  }
});

test('paymentSchema requires integer positive amounts and valid methods', () => {
  const decimal = paymentSchema.safeParse({
    booking_id: 1,
    amount: 4500.5,
    payment_method: 'Credit Card',
    payment_date: '2026-12-03',
    payment_status: 'Paid',
  });
  assert.equal(decimal.success, false);

  const valid = paymentSchema.safeParse({
    booking_id: 1,
    amount: 4500,
    payment_method: 'GCash',
    payment_date: '2026-12-03',
    payment_status: 'Paid',
  });
  assert.equal(valid.success, true);
});

test('computePaymentStats calculates count, total, average, highest, and lowest', () => {
  assert.deepEqual(computePaymentStats([]), {
    count: 0,
    totalAmount: 0,
    averageAmount: 0,
    highestAmount: 0,
    lowestAmount: 0,
  });

  assert.deepEqual(computePaymentStats([4000, 12000, 8000]), {
    count: 3,
    totalAmount: 24000,
    averageAmount: 8000,
    highestAmount: 12000,
    lowestAmount: 4000,
  });
});

test('parsePositiveIntId validates positive integer route params', () => {
  assert.equal(parsePositiveIntId('42'), 42);
  assert.equal(parsePositiveIntId('0'), null);
  assert.equal(parsePositiveIntId('-3'), null);
  assert.equal(parsePositiveIntId('abc'), null);
});

test('database error classifiers detect FK and unique violations across SQLite/MySQL/Prisma', () => {
  assert.equal(isForeignKeyConstraintError(new Error('FOREIGN KEY constraint failed')), true);
  assert.equal(isForeignKeyConstraintError({ code: 'P2003' }), true);
  assert.equal(isForeignKeyConstraintError(new Error('Other error')), false);

  assert.equal(isUniqueConstraintError(new Error('UNIQUE constraint failed: Airport.airport_code')), true);
  assert.equal(isUniqueConstraintError({ code: 'P2002' }), true);
});
