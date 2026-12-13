import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "./AuthContext";

const BookingContext = createContext(null);

export function BookingProvider({ children }) {
  const { token } = useAuth();
  const [bookings, setBookings] = useState([]);

  const fetchBookings = useCallback(async () => {
    const response = await apiRequest("/bookings/me", { token });
    setBookings(response.bookings || []);
    return response.bookings || [];
  }, [token]);

  const bookTickets = useCallback(async (eventId, tickets) => {
    return apiRequest(`/events/${eventId}/book`, {
      token, method: "POST", body: { tickets },
    });
  }, [token]);

  const cancelBooking = useCallback(async (bookingId) => {
    return apiRequest(`/bookings/${bookingId}/cancel`, {
      token, method: "POST",
    });
  }, [token]);

  const value = useMemo(() => ({
    bookings, setBookings, fetchBookings, bookTickets, cancelBooking,
  }), [bookings, fetchBookings, bookTickets, cancelBooking]);

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBookings() {
  const context = useContext(BookingContext);
  if (!context) throw new Error("useBookings must be used inside BookingProvider");
  return context;
}
