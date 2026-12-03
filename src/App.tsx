import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './hooks/useTheme';
import { AppLayout } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { FlightsPage } from './pages/FlightsPage';
import { AirlinesPage } from './pages/AirlinesPage';
import { AircraftPage } from './pages/AircraftPage';
import { AirportsPage } from './pages/AirportsPage';
import { TerminalsGatesPage } from './pages/TerminalsGatesPage';
import { PassengersPage } from './pages/PassengersPage';
import { BookingsPage } from './pages/BookingsPage';
import { TicketsPage } from './pages/TicketsPage';
import { BaggagePage } from './pages/BaggagePage';
import { CheckInBoardingPage } from './pages/CheckInBoardingPage';
import { CrewPage } from './pages/CrewPage';
import { FlightCrewPage } from './pages/FlightCrewPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/flights" element={<FlightsPage />} />
            <Route path="/airlines" element={<AirlinesPage />} />
            <Route path="/aircraft" element={<AircraftPage />} />
            <Route path="/airports" element={<AirportsPage />} />
            <Route path="/terminals-gates" element={<TerminalsGatesPage />} />
            <Route path="/passengers" element={<PassengersPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/baggage" element={<BaggagePage />} />
            <Route path="/checkin-boarding" element={<CheckInBoardingPage />} />
            <Route path="/crew" element={<CrewPage />} />
            <Route path="/flight-assignments" element={<FlightCrewPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/reports/flights" element={<ReportsPage />} />
            <Route path="/reports/passengers" element={<ReportsPage />} />
            <Route path="/reports/payments" element={<ReportsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
