import { describe, expect, it } from "vitest";
import { filterEvents, formatCurrency, getEventState, isEventBookable } from "./eventUtils";

const events = [
  { _id: "1", name: "Indie Music Night", venue: "Delhi Arena", category: "concert", ticketPrice: 1200, date: "2027-06-15T18:00:00.000Z", seatsAvailable: 80 },
  { _id: "2", name: "Tech Summit", venue: "Noida Expo", category: "conference", ticketPrice: 2500, date: "2027-07-15T10:00:00.000Z", seatsAvailable: 0 },
  { _id: "3", name: "City Football Final", venue: "Delhi Stadium", category: "sports", ticketPrice: 800, date: "2027-08-15T18:00:00.000Z", seatsAvailable: 40 },
];

describe("event utilities", () => {
  it("filters events by search text and category", () => {
    const result = filterEvents(events, { query: "delhi", category: "concert", maxPrice: "" });
    expect(result.map((event) => event._id)).toEqual(["1"]);
  });

  it("filters events by maximum price", () => {
    const result = filterEvents(events, { query: "", category: "all", maxPrice: "1000" });
    expect(result.map((event) => event._id)).toEqual(["3"]);
  });

  it("marks sold-out events as unavailable", () => {
    expect(getEventState(events[1], new Date("2027-01-01"))).toBe("sold-out");
    expect(isEventBookable(events[1], new Date("2027-01-01"))).toBe(false);
  });

  it("disables booking for events that have already started", () => {
    const event = { ...events[0], date: "2026-01-01T10:00:00.000Z" };
    expect(getEventState(event, new Date("2026-02-01"))).toBe("started");
    expect(isEventBookable(event, new Date("2026-02-01"))).toBe(false);
  });

  it("formats prices as Indian rupees", () => {
    expect(formatCurrency(1200)).toContain("1,200");
  });
});
