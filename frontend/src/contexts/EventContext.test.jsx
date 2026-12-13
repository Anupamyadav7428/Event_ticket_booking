import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "./AuthContext";
import { EventProvider, useEvents } from "./EventContext";

const event = { _id: "event-1", name: "Music Night" };

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function EventProbe() {
  const { fetchEvents, createEvent, updateEvent, deleteEvent, addSeats } = useEvents();

  return (
    <div>
      <button onClick={() => fetchEvents({
        query: "music",
        category: "concert",
        startDate: "2027-01-01",
        endDate: "2027-12-31",
        minPrice: "10",
        maxPrice: "100",
      })}>
        Fetch events
      </button>
      <button onClick={() => createEvent({ name: event.name })}>Create event</button>
      <button onClick={() => updateEvent(event._id, { name: "Updated" })}>Update event</button>
      <button onClick={() => deleteEvent(event._id)}>Delete event</button>
      <button onClick={() => addSeats(event._id, 5)}>Add seats</button>
    </div>
  );
}

describe("EventContext", () => {
  beforeEach(() => {
    localStorage.setItem("event-ticket-token", "saved-token");
    vi.stubGlobal("fetch", vi.fn((url) => {
      if (String(url).includes("/auth/me")) return Promise.resolve(jsonResponse({ user: { id: "user-1" } }));
      if (String(url).includes("/events/search")) return Promise.resolve(jsonResponse({ events: [event] }));
      return Promise.resolve(jsonResponse({ success: true, event }));
    }));
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("uses the authenticated API for listing and admin event operations", async () => {
    render(
      <AuthProvider>
        <EventProvider>
          <EventProbe />
        </EventProvider>
      </AuthProvider>
    );

    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/me"),
      expect.any(Object)
    ));

    fireEvent.click(screen.getByRole("button", { name: "Fetch events" }));
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));
    fireEvent.click(screen.getByRole("button", { name: "Update event" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete event" }));
    fireEvent.click(screen.getByRole("button", { name: "Add seats" }));

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(6));
    const calls = fetch.mock.calls;
    expect(calls[1][0]).toContain(
      "/events/search?q=music&category=concert&startDate=2027-01-01&endDate=2027-12-31&minPrice=10&maxPrice=100"
    );
    expect(calls.slice(1).every(([, options]) =>
      options.headers.Authorization === "Bearer saved-token"
    )).toBe(true);
    expect(calls.slice(2).map(([, options]) => options.method || "GET")).toEqual([
      "POST", "PUT", "DELETE", "POST",
    ]);
  });
});
