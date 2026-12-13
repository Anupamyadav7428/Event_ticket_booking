import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { AuthProvider } from "./contexts/AuthContext";
import { BookingProvider } from "./contexts/BookingContext";
import { EventProvider } from "./contexts/EventContext";

const user = {
  id: "user-1",
  name: "Taylor User",
  email: "taylor@example.com",
  role: "user",
};

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function renderApp() {
  return render(
    <AuthProvider>
      <EventProvider>
        <BookingProvider>
          <App />
        </BookingProvider>
      </EventProvider>
    </AuthProvider>
  );
}

function installApi() {
  const event = {
    _id: "event-1",
    eventCode: "EVT-1",
    name: "Music Night",
    venue: "City Arena",
    category: "concert",
    date: new Date(Date.now() + 86_400_000).toISOString(),
    ticketPrice: 500,
    seatsAvailable: 4,
  };
  const bookings = [];

  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    const path = new URL(url).pathname;
    if (path === "/api/auth/login" || path === "/api/auth/register") {
      return jsonResponse({ token: "session-token", user });
    }
    if (path === "/api/auth/me") return jsonResponse({ user });
    if (path === "/api/events" || path === "/api/events/search") {
      return jsonResponse({ events: [{ ...event }] });
    }
    if (path === "/api/bookings/me") return jsonResponse({ bookings: [...bookings] });
    if (path === "/api/events/event-1/book") {
      const { tickets } = JSON.parse(options.body);
      event.seatsAvailable -= tickets;
      bookings.push({
        _id: "booking-1",
        user: user.id,
        event: { ...event },
        tickets,
        ticketPriceAtBooking: event.ticketPrice,
        totalPrice: event.ticketPrice * tickets,
        status: "confirmed",
        bookedAt: new Date().toISOString(),
      });
      return jsonResponse({ success: true });
    }
    return jsonResponse({ success: true });
  }));
}

describe("Event booking application", () => {
  beforeEach(() => {
    localStorage.clear();
    installApi();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("switches between login and validated registration forms", async () => {
    const interaction = userEvent.setup();
    renderApp();

    expect(screen.getByRole("heading", { name: "Sign in to gather." })).toBeInTheDocument();
    await interaction.click(screen.getByRole("button", { name: "Create an account" }));

    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toBeRequired();
    expect(screen.getByLabelText("Email address")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("minLength", "8");
  });

  it("logs in, browses events, books tickets, and shows the booking history", async () => {
    const interaction = userEvent.setup();
    renderApp();

    await interaction.type(screen.getByLabelText("Email address"), "taylor@example.com");
    await interaction.type(screen.getByLabelText("Password"), "StrongPass123!");
    await interaction.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Music Night")).toBeInTheDocument();
    expect(localStorage.getItem("event-ticket-token")).toBe("session-token");

    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-14" } });
    fireEvent.change(screen.getByLabelText("Minimum price"), { target: { value: "200" } });
    await waitFor(() => {
      expect(fetch.mock.calls.some(([url]) =>
        String(url).includes("startDate=2026-12-14") &&
        String(url).includes("minPrice=200")
      )).toBe(true);
    }, { timeout: 3000 });

    await interaction.click(screen.getByRole("button", { name: "Increase tickets" }));
    await interaction.click(screen.getByRole("button", { name: /Book tickets/ }));
    expect(await screen.findByText("Tickets booked successfully.")).toBeInTheDocument();

    await interaction.click(screen.getByRole("button", { name: /My bookings/ }));
    expect(await screen.findByText("2 ticket(s)")).toBeInTheDocument();
    expect(screen.getByText("₹1,000")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Manage" })).not.toBeInTheDocument();
  });

  it("shows management navigation only for an administrator", async () => {
    installApi();
    fetch.mockImplementation(async (url, options = {}) => {
      const path = new URL(url).pathname;
      if (path === "/api/auth/login" || path === "/api/auth/register" || path === "/api/auth/me") {
        return jsonResponse({ token: "admin-token", user: { ...user, role: "admin" } });
      }
      if (path === "/api/events" || path === "/api/events/search") return jsonResponse({ events: [] });
      if (path === "/api/bookings/me") return jsonResponse({ bookings: [] });
      return jsonResponse({ success: true });
    });

    const interaction = userEvent.setup();
    renderApp();
    await interaction.type(screen.getByLabelText("Email address"), "admin@example.com");
    await interaction.type(screen.getByLabelText("Password"), "StrongPass123!");
    await interaction.click(screen.getByRole("button", { name: "Sign in" }));
    await interaction.click(await screen.findByRole("button", { name: "Manage" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Event management" })).toBeInTheDocument();
    });
  });
});
