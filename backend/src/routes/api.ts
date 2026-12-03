import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';

export const prismaRouter = Router();

function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({ success: false, error: { message } });
}

function handlePrismaError(res: Response, err: unknown, entity: string) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2003') {
      return sendError(res, 409, `${entity} cannot be modified or deleted because it is referenced by related records.`);
    }
    if (err.code === 'P2002') {
      return sendError(res, 409, `Duplicate unique value detected for ${entity}.`);
    }
    if (err.code === 'P2025') {
      return sendError(res, 404, `${entity} record not found.`);
    }
  }
  console.error(`[Prisma Error - ${entity}]`, err);
  return sendError(res, 500, `Failed to process ${entity.toLowerCase()} operation.`);
}

prismaRouter.get('/dashboard', async (_req: Request, res: Response) => {
  try {
    const [
      totalFlights,
      totalPassengers,
      confirmedBookings,
      paymentAgg,
      scheduledFlights,
      delayedFlights,
      cancelledFlights,
      recentBookings,
      upcomingFlights,
    ] = await Promise.all([
      prisma.flightTable.count(),
      prisma.passengerTable.count(),
      prisma.booking.count({ where: { booking_status: 'Confirmed' } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { payment_status: 'Paid' } }),
      prisma.flightTable.count({ where: { flight_status: 'Scheduled' } }),
      prisma.flightTable.count({ where: { flight_status: 'Delayed' } }),
      prisma.flightTable.count({ where: { flight_status: 'Cancelled' } }),
      prisma.booking.findMany({
        take: 6,
        orderBy: [{ booking_date: 'desc' }, { booking_id: 'desc' }],
        include: { passenger: true, flight: true },
      }),
      prisma.flightTable.findMany({
        take: 6,
        orderBy: [{ flight_date: 'asc' }, { departure_time: 'asc' }],
        include: { airline: true, departureAirport: true, destinationAirport: true, gate: true },
      }),
    ]);

    const statusRows = await prisma.flightTable.groupBy({
      by: ['flight_status'],
      _count: { flight_id: true },
    });

    res.json({
      success: true,
      data: {
        metrics: {
          totalFlights,
          totalPassengers,
          confirmedBookings,
          totalPaymentAmount: paymentAgg._sum.amount ?? 0,
          scheduledFlights,
          delayedFlights,
          cancelledFlights,
        },
        statusBreakdown: statusRows.map((r) => ({ status: r.flight_status, count: r._count.flight_id })),
        recentBookings: recentBookings.map((b) => ({
          booking_id: b.booking_id,
          booking_reference: b.booking_reference,
          booking_date: b.booking_date,
          booking_status: b.booking_status,
          passenger_name: `${b.passenger.first_name} ${b.passenger.last_name}`,
          flight_number: b.flight.flight_number,
        })),
        upcomingFlights: upcomingFlights.map((f) => ({
          flight_id: f.flight_id,
          flight_number: f.flight_number,
          flight_date: f.flight_date,
          departure_time: f.departure_time,
          arrival_time: f.arrival_time,
          flight_status: f.flight_status,
          airline_name: f.airline.airline_name,
          departure_code: f.departureAirport.airport_code,
          departure_city: f.departureAirport.city,
          destination_code: f.destinationAirport.airport_code,
          destination_city: f.destinationAirport.city,
          gate_number: f.gate.gate_number,
        })),
      },
    });
  } catch (err) {
    handlePrismaError(res, err, 'Dashboard');
  }
});

// Boarding status enforcement via Prisma transaction
const boardingPatch = z.object({
  boarding_status: z.enum(['Not Boarded', 'Boarded', 'Denied']).optional(),
  boarding_group: z.string().min(1).max(20).optional(),
});

prismaRouter.patch('/boarding/:id/status', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const parsed = boardingPatch.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    return sendError(res, 400, 'Invalid boarding update request.');
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.boardingTable.findUnique({ where: { boarding_id: id } });
      if (!existing) throw new Error('NOT_FOUND');

      if (parsed.data.boarding_status === 'Boarded') {
        const checkIn = await tx.checkIn.findFirst({
          where: { passenger_id: existing.passenger_id, flight_id: existing.flight_id },
        });
        if (!checkIn || checkIn.checkin_status !== 'Completed') {
          throw new Error('CHECKIN_REQUIRED');
        }
      }

      return tx.boardingTable.update({
        where: { boarding_id: id },
        data: {
          boarding_status: parsed.data.boarding_status ?? existing.boarding_status,
          boarding_group: parsed.data.boarding_group ?? existing.boarding_group,
        },
      });
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      return sendError(res, 404, 'Boarding record not found.');
    }
    if (err instanceof Error && err.message === 'CHECKIN_REQUIRED') {
      return sendError(res, 422, 'Boarding blocked: Passenger check-in must be Completed first.');
    }
    handlePrismaError(res, err, 'Boarding');
  }
});

// Payment aggregate report via Prisma + MySQL raw SQL
prismaRouter.get('/reports/payments', async (_req: Request, res: Response) => {
  try {
    const [totals, byMethod, aboveAveragePayments] = await Promise.all([
      prisma.payment.aggregate({
        _count: { payment_id: true },
        _sum: { amount: true },
        _avg: { amount: true },
        _max: { amount: true },
        _min: { amount: true },
      }),
      prisma.payment.groupBy({
        by: ['payment_method'],
        _count: { payment_id: true },
        _sum: { amount: true },
        _avg: { amount: true },
      }),
      prisma.$queryRaw`
        SELECT pay.payment_id, b.booking_reference,
               CONCAT(p.first_name, ' ', p.last_name) AS passenger_name,
               pay.amount, pay.payment_method, pay.payment_status
        FROM Payment pay
        INNER JOIN Booking b ON pay.booking_id = b.booking_id
        INNER JOIN PassengerTable p ON b.passenger_id = p.passenger_id
        WHERE pay.amount > (SELECT AVG(amount) FROM Payment)
        ORDER BY pay.amount DESC
      `,
    ]);

    res.json({
      success: true,
      data: {
        totals: {
          total_transactions: totals._count.payment_id,
          total_amount: totals._sum.amount ?? 0,
          average_amount: Math.round(totals._avg.amount ?? 0),
          highest_amount: totals._max.amount ?? 0,
          lowest_amount: totals._min.amount ?? 0,
        },
        byMethod: byMethod.map((m) => ({
          payment_method: m.payment_method,
          transaction_count: m._count.payment_id,
          total_amount: m._sum.amount ?? 0,
          average_amount: Math.round(m._avg.amount ?? 0),
        })),
        aboveAveragePayments,
      },
    });
  } catch (err) {
    handlePrismaError(res, err, 'Payment Report');
  }
});
