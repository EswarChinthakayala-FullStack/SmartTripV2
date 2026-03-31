import React, { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthContext } from './context/AuthContext';

import Navbar from './components/Navbar';

// Existing pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import RegisterPage from './pages/RegisterPage';
import Dashboard from './pages/Dashboard';
import AiPlanner from './pages/AiPlanner';
import ItineraryView from './pages/ItineraryView';
import ChatAssistant from './pages/ChatAssistant';
import ExpenseManager from './pages/ExpenseManager';

// New pages — Modules 2, 4, 5, 8, 9, 10, 12
import BookingSearch from './pages/BookingSearch';
import SafetySOS from './pages/SafetySOS';
import WeatherDashboard from './pages/WeatherDashboard';
import PackingChecklist from './pages/PackingChecklist';
import GroupTrip from './pages/GroupTrip';
import Analytics from './pages/Analytics';
import NearbyExplore from './pages/NearbyExplore';
import AdvancedPlanner from './pages/AdvancedPlanner';
import FlightExplorer from './pages/FlightExplorer';
import TrainExplorer from './pages/TrainExplorer';
import HotelExplorer from './pages/HotelExplorer';
import ShoppingExplorer from './pages/ShoppingExplorer';
import HospitalExplorer from './pages/HospitalExplorer';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

import { ThemeProvider } from './components/theme-provider';
import AppLayout from './components/AppLayout';
import NotFound from './pages/Notfound';
import TermsPage from './pages/TermsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import { Toaster } from "@/components/ui/sonner";

const PublicLayout = () => {
  return (
    <div className="flex flex-col min-h-screen bg-[#fffdf5] dark:bg-[#121110]">
      <Navbar />
      <main className="flex-1 pb-16 md:pb-24">
        <Outlet />
      </main>
    </div>
  );
};

const AuthRedirect = ({ children }) => {
  const { user } = useContext(AuthContext);
  return user ? <Navigate to="/dashboard" /> : children;
};

const PrivateRoute = ({ children }) => {
  const { user } = useContext(AuthContext);
  return user ? children : <Navigate to="/login" />;
};

function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="smart-trip-theme">
      <Router>
        <Routes>
          {/* Public routes — Restricted if logged in */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<AuthRedirect><LandingPage /></AuthRedirect>} />
            <Route path="/login" element={<AuthRedirect><LoginPage /></AuthRedirect>} />
            <Route path="/register" element={<AuthRedirect><RegisterPage /></AuthRedirect>} />
            <Route path="/forgot-password" element={<AuthRedirect><ForgotPasswordPage /></AuthRedirect>} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
          </Route>

          {/* App routes — Restricted if NOT logged in */}
          <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/planner" element={<AiPlanner />} />
            <Route path="/itinerary/:id" element={<ItineraryView />} />
            <Route path="/assistant" element={<ChatAssistant />} />
            <Route path="/assistant/:id" element={<ChatAssistant />} />
            <Route path="/expenses/:id" element={<ExpenseManager />} />

            {/* Module 2: Bookings */}
            <Route path="/bookings/:id" element={<BookingSearch />} />

            {/* Module 4: Nearby Explore */}
            <Route path="/explore" element={<NearbyExplore />} />

            {/* Module 5: Safety & SOS */}
            <Route path="/safety" element={<SafetySOS />} />

            {/* Module 8: Weather */}
            <Route path="/weather" element={<WeatherDashboard />} />
            <Route path="/weather/:id" element={<WeatherDashboard />} />

            {/* Module 9: Packing Checklist */}
            <Route path="/packing/:id" element={<PackingChecklist />} />

            {/* Module 10: Group Trip */}
            <Route path="/group/:id" element={<GroupTrip />} />

            {/* Module 12: Analytics */}
            <Route path="/analytics" element={<Analytics />} />

            {/* Advanced Planner */}
            <Route path="/advanced-planner" element={<AdvancedPlanner />} />

            {/* Flight Explorer */}
            <Route path="/flight-explorer" element={<FlightExplorer />} />

            {/* Rail Explorer */}
            <Route path="/train-explorer" element={<TrainExplorer />} />

            {/* Hotel Explorer */}
            <Route path="/hotel-explorer" element={<HotelExplorer />} />

            {/* Shopping Explorer */}
            <Route path="/shopping-explorer" element={<ShoppingExplorer />} />

            {/* Hospital Explorer */}
            <Route path="/hospital-explorer" element={<HospitalExplorer />} />

            {/* Account */}
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />

            <Route path="*" element={<NotFound/>}/>
          </Route>
        </Routes>
      </Router>
      <Toaster />
    </ThemeProvider>
  );
}

export default App;
