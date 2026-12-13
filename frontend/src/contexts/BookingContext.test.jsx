import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "./AuthContext";
import { BookingProvider, useBookings } from "./BookingContext";

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function BookingProbe() {
  const { fetchBookings, bookTickets, cancelBooking } = useBookings();

  return (
    <div>
      <button onClick={fetchBookings}>Fetch bookings</button>
      <button onClick={() => bookTickets("event-1", 2)}>Book tickets</button>
      <button onClick={() => cancelBooking("booking-1")}>Cancel booking</button>
    </div>
  );
}

describe("BookingContext", () => {
  beforeEach(() => {
    localStorage.setItem("event-ticket-token", "saved-token");
    vi.stubGlobal("fetch", vi.fn((url) => {
      if (String(url).includes("/auth/me")) return Promise.resolve(jsonResponse({ user: { id: "user-1" } }));
      if (String(url).includes("/bookings/me")) return Promise.resolve(jsonResponse({ bookings: [] }));
      return Promise.resolve(jsonResponse({ success: true }));
    }));
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("fetches, creates, and cancels bookings with the current token", async () => {
    render(
      <AuthProvider>
        <BookingProvider>
          <BookingProbe />
        </BookingProvider>
      </AuthProvider>
    );

    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/me"),
      expect.any(Object)
    ));

    fireEvent.click(screen.getByRole("button", { name: "Fetch bookings" }));
    fireEvent.click(screen.getByRole("button", { name: "Book tickets" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel booking" }));

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(4));
    const calls = fetch.mock.calls;
    expect(calls[1][0]).toContain("/bookings/me");
    expect(calls[2][0]).toContain("/events/event-1/book");
    expect(JSON.parse(calls[2][1].body)).toEqual({ tickets: 2 });
    expect(calls[3][0]).toContain("/bookings/booking-1/cancel");
    expect(calls[1][1].headers.Authorization).toBe("Bearer saved-token");
    expect(calls[2][1].headers.Authorization).toBe("Bearer saved-token");
    expect(calls[3][1].headers.Authorization).toBe("Bearer saved-token");
  });
});
