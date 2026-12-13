const request = require("supertest");
const jwt = require("jsonwebtoken");

jest.mock("../src/models/User", () => {
  const MockUser = jest.fn();
  MockUser.findById = jest.fn((id) => Promise.resolve({
    _id: id,
    name: "Test User",
    email: "test@example.com",
    role: id === "admin-1" ? "admin" : "user",
  }));
  return MockUser;
});

jest.mock("../src/models/Event", () => {
  const MockEvent = jest.fn();
  MockEvent.findOneAndUpdate = jest.fn();
  MockEvent.findById = jest.fn();
  MockEvent.updateOne = jest.fn();
  return MockEvent;
});

jest.mock("../src/models/Booking", () => {
  const MockBooking = jest.fn().mockImplementation(function BookingDocument(data) {
    Object.assign(this, data);
    this._id = "booking-123";
    this.save = jest.fn().mockResolvedValue(this);
  });
  MockBooking.find = jest.fn();
  MockBooking.findById = jest.fn();
  MockBooking.findOneAndUpdate = jest.fn();
  return MockBooking;
});

const Event = require("../src/models/Event");
const Booking = require("../src/models/Booking");
const app = require("../src/app");

const secret = "test-secret-that-is-long-enough-for-tests";
const userToken = jwt.sign({ role: "user" }, secret, { subject: "user-1", expiresIn: "1d" });
const otherUserToken = jwt.sign({ role: "user" }, secret, { subject: "user-2", expiresIn: "1d" });
const adminToken = jwt.sign({ role: "admin" }, secret, { subject: "admin-1", expiresIn: "1d" });

const futureEvent = (overrides = {}) => ({
  _id: "event-123",
  date: new Date(Date.now() + 86_400_000),
  ticketPrice: 250,
  seatsAvailable: 10,
  ...overrides,
});

describe("Ticket booking API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = secret;
    Event.updateOne.mockResolvedValue({ matchedCount: 1 });
  });

  test("requires authentication to book tickets", async () => {
    const response = await request(app).post("/api/events/event-123/book").send({ tickets: 2 });
    expect(response.status).toBe(401);
  });

  test.each([0, -1, 1.5, "2", null])("rejects an invalid ticket count: %p", async (tickets) => {
    const response = await request(app)
      .post("/api/events/event-123/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets });

    expect(response.status).toBe(400);
    expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test("does not reserve seats when the event has insufficient availability", async () => {
    Event.findOneAndUpdate.mockResolvedValue(null);
    Event.findById.mockResolvedValue(futureEvent({ seatsAvailable: 1 }));

    const response = await request(app)
      .post("/api/events/event-123/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(409);
    expect(Booking).not.toHaveBeenCalled();
  });

  test("rejects booking for an event that has already started", async () => {
    Event.findOneAndUpdate.mockResolvedValue(null);
    Event.findById.mockResolvedValue(futureEvent({ date: new Date(Date.now() - 1000) }));

    const response = await request(app)
      .post("/api/events/event-123/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(400);
    expect(Booking).not.toHaveBeenCalled();
  });

  test("creates a booking and reserves the requested seats at the current ticket price", async () => {
    Event.findOneAndUpdate.mockResolvedValue(futureEvent({ seatsAvailable: 8 }));

    const response = await request(app)
      .post("/api/events/event-123/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      tickets: 2,
      ticketPriceAtBooking: 250,
      totalPrice: 500,
      status: "confirmed",
    });
    expect(Event.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "event-123", date: { $gt: expect.any(Date) }, seatsAvailable: { $gte: 2 } },
      { $inc: { seatsAvailable: -2 } },
      { new: true }
    );
    expect(Booking).toHaveBeenCalledWith(expect.objectContaining({
      user: "user-1",
      event: "event-123",
      tickets: 2,
      ticketPriceAtBooking: 250,
      totalPrice: 500,
      status: "confirmed",
    }));
  });

  test("restores reserved seats if booking persistence fails", async () => {
    Event.findOneAndUpdate.mockResolvedValue(futureEvent({ seatsAvailable: 8 }));
    Booking.mockImplementationOnce(function FailedBooking() {
      this.save = jest.fn().mockRejectedValue(new Error("database write failed"));
    });

    const response = await request(app)
      .post("/api/events/event-123/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(500);
    expect(Event.updateOne).toHaveBeenCalledWith(
      { _id: "event-123" },
      { $inc: { seatsAvailable: 2 } }
    );
  });

  test("returns only the authenticated user's bookings", async () => {
    const bookings = [{ _id: "booking-123", user: "user-1", tickets: 2 }];
    Booking.find.mockResolvedValue(bookings);

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toEqual(bookings);
    expect(Booking.find).toHaveBeenCalledWith({ user: "user-1" });
  });

  test("prevents a different user from cancelling a booking", async () => {
    Booking.findById.mockResolvedValue({
      _id: "booking-123",
      user: { toString: () => "user-1" },
      event: "event-123",
      tickets: 2,
      status: "confirmed",
    });

    const response = await request(app)
      .post("/api/bookings/booking-123/cancel")
      .set("Authorization", `Bearer ${otherUserToken}`);

    expect(response.status).toBe(403);
    expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
    expect(Event.updateOne).not.toHaveBeenCalled();
  });

  test("does not allow cancellation after the event starts", async () => {
    Booking.findById.mockResolvedValue({
      _id: "booking-123",
      user: { toString: () => "user-1" },
      event: "event-123",
      tickets: 2,
      status: "confirmed",
    });
    Event.findById.mockResolvedValue(futureEvent({ date: new Date(Date.now() - 1000) }));

    const response = await request(app)
      .post("/api/bookings/booking-123/cancel")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(400);
    expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test("cancels a confirmed booking once and restores its seats", async () => {
    Booking.findById.mockResolvedValue({
      _id: "booking-123",
      user: { toString: () => "user-1" },
      event: "event-123",
      tickets: 2,
      status: "confirmed",
    });
    Event.findById.mockResolvedValue(futureEvent());
    Booking.findOneAndUpdate.mockResolvedValue({ _id: "booking-123", status: "cancelled" });

    const response = await request(app)
      .post("/api/bookings/booking-123/cancel")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe("cancelled");
    expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "booking-123", user: "user-1", status: "confirmed" },
      { $set: { status: "cancelled", cancelledAt: expect.any(Date) } },
      { new: true }
    );
    expect(Event.updateOne).toHaveBeenCalledWith(
      { _id: "event-123" },
      { $inc: { seatsAvailable: 2 } }
    );
  });

  test("prevents regular users from adding seats", async () => {
    const response = await request(app)
      .post("/api/events/event-123/add-seats")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ seats: 5 });

    expect(response.status).toBe(403);
    expect(Event.findById).not.toHaveBeenCalled();
  });

  test("allows admins to add a positive whole number of seats", async () => {
    Event.findById.mockResolvedValue(futureEvent({ seatsAvailable: 10 }));
    Event.findByIdAndUpdate = jest.fn().mockResolvedValue(futureEvent({ seatsAvailable: 15 }));

    const response = await request(app)
      .post("/api/events/event-123/add-seats")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 5 });

    expect(response.status).toBe(200);
    expect(response.body.event.seatsAvailable).toBe(15);
    expect(Event.findByIdAndUpdate).toHaveBeenCalledWith(
      "event-123",
      { $inc: { seatsAvailable: 5 } },
      { new: true, runValidators: true }
    );
  });

  test("rejects non-positive or fractional seat additions", async () => {
    const response = await request(app)
      .post("/api/events/event-123/add-seats")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1.25 });

    expect(response.status).toBe(400);
    expect(Event.findById).not.toHaveBeenCalled();
  });
});
