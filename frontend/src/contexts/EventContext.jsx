import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { apiRequest, buildEventQuery } from "../api/client";
import { useAuth } from "./AuthContext";

const EventContext = createContext(null);

export function EventProvider({ children }) {
  const { token } = useAuth();
  const [events, setEvents] = useState([]);

  const fetchEvents = useCallback(async (filters = {}) => {
    const response = await apiRequest(buildEventQuery(filters), { token });
    setEvents(response.events || []);
    return response.events || [];
  }, [token]);

  const createEvent = useCallback(async (eventData) => {
    const response = await apiRequest("/events", { token, method: "POST", body: eventData });
    return response;
  }, [token]);

  const updateEvent = useCallback(async (eventId, eventData) => {
    return apiRequest(`/events/${eventId}`, { token, method: "PUT", body: eventData });
  }, [token]);

  const deleteEvent = useCallback(async (eventId) => {
    return apiRequest(`/events/${eventId}`, { token, method: "DELETE" });
  }, [token]);

  const addSeats = useCallback(async (eventId, seats) => {
    return apiRequest(`/events/${eventId}/add-seats`, {
      token, method: "POST", body: { seats },
    });
  }, [token]);

  const value = useMemo(() => ({
    events, setEvents, fetchEvents, createEvent, updateEvent, deleteEvent, addSeats,
  }), [events, fetchEvents, createEvent, updateEvent, deleteEvent, addSeats]);

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
}

export function useEvents() {
  const context = useContext(EventContext);
  if (!context) throw new Error("useEvents must be used inside EventProvider");
  return context;
}
