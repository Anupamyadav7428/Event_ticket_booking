const request = require("supertest");
const jwt = require("jsonwebtoken");

jest.mock("../src/models/User", () => {
  const MockUser = jest.fn();
  MockUser.findById = jest.fn((id) =>
    Promise.resolve({
      _id: id,
      name: "Test User",
      email: "test@example.com",
      role: id === "admin-1" ? "admin" : "user",
    })
  );
  return MockUser;
});

jest.mock("../src/models/Event", () => {
  const MockEvent = jest.fn().mockImplementation(function EventDocument(data) {
    Object.assign(this, data);
    this._id = "event-123";
    this.save = jest.fn().mockResolvedValue(this);
  });
  MockEvent.find = jest.fn();
  MockEvent.findOne = jest.fn();
  MockEvent.findById = jest.fn();
  MockEvent.findByIdAndUpdate = jest.fn();
  MockEvent.findByIdAndDelete = jest.fn();
  return MockEvent;
});

jest.mock("../src/models/Booking", () => {
  const MockBooking = jest.fn();
  MockBooking.findOne = jest.fn();
  return MockBooking;
});

const Event = require("../src/models/Event");
const Booking = require("../src/models/Booking");
const app = require("../src/app");

const secret = "test-secret-that-is-long-enough-for-tests";
const userToken = jwt.sign({ role: "user" }, secret, { subject: "user-1", expiresIn: "1d" });
const adminToken = jwt.sign({ role: "admin" }, secret, { subject: "admin-1", expiresIn: "1d" });

const eventPayload = () => ({
  eventCode: "EVT-2027-001",
  name: "Tech Conference",
  venue: "Delhi Convention Centre",
  category: "conference",
  date: "2027-06-15T10:00:00.000Z",
  ticketPrice: 1200,
  seatsAvailable: 250,
});

describe("Events API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = secret;
    Booking.findOne.mockResolvedValue(null);
  });

  test("requires authentication to list events", async () => {
    const response = await request(app).get("/api/events");
    expect(response.status).toBe(401);
  });

  test("lists upcoming events for an authenticated user", async () => {
    const upcoming = [{ _id: "event-1", name: "Future Event" }];
    Event.find.mockReturnValue({ sort: jest.fn().mockResolvedValue(upcoming) });

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual(upcoming);
    expect(Event.find).toHaveBeenCalledWith({
      date: { $gt: expect.any(Date) },
    });
  });

  test("allows an admin to create an event", async () => {
    Event.findOne.mockResolvedValue(null);

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload());

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.event).toMatchObject({
      eventCode: "EVT-2027-001",
      name: "Tech Conference",
    });
  });

  test("prevents a regular user from creating an event", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(eventPayload());

    expect(response.status).toBe(403);
    expect(Event.findOne).not.toHaveBeenCalled();
  });

  test("rejects duplicate event codes", async () => {
    Event.findOne.mockResolvedValue({ _id: "existing-event" });

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload());

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/event code/i);
  });

  test("rejects invalid event data", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...eventPayload(), ticketPrice: -10, seatsAvailable: 1.5 });

    expect(response.status).toBe(400);
    expect(Event.findOne).not.toHaveBeenCalled();
  });

  test("rejects an event name longer than the model limit", async () => {
    Event.findOne.mockResolvedValue(null);
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...eventPayload(), name: "x".repeat(121) });

    expect(response.status).toBe(400);
    expect(Event.findOne).not.toHaveBeenCalled();
  });

  test("rejects event creation when the request body is missing", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test("searches events by text, category, date range, and price range", async () => {
    Event.find.mockReturnValue({ sort: jest.fn().mockResolvedValue([]) });

    const response = await request(app)
      .get("/api/events/search")
      .query({
        q: "tech",
        category: "conference",
        startDate: "2027-01-01",
        endDate: "2027-12-31",
        minPrice: "500",
        maxPrice: "2000",
      })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    const query = Event.find.mock.calls[0][0];
    expect(query.$or).toHaveLength(4);
    expect(query.$or[3].eventCode).toEqual(expect.any(RegExp));
    expect(query.category).toBe("conference");
    expect(query.date.$gte).toBeInstanceOf(Date);
    expect(query.date.$lte).toBeInstanceOf(Date);
    expect(query.ticketPrice).toEqual({ $gte: 500, $lte: 2000 });
  });

  test("allows admins to update an event", async () => {
    Event.findById.mockResolvedValue({ _id: "event-123", eventCode: "EVT-2027-001" });
    Event.findOne.mockResolvedValue(null);
    Event.findByIdAndUpdate.mockResolvedValue({ _id: "event-123", name: "Updated Conference" });

    const response = await request(app)
      .put("/api/events/event-123")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Conference" });

    expect(response.status).toBe(200);
    expect(response.body.event.name).toBe("Updated Conference");
    expect(Event.findByIdAndUpdate).toHaveBeenCalledWith(
      "event-123",
      { name: "Updated Conference" },
      { new: true, runValidators: true }
    );
  });

  test("allows admins to delete an event", async () => {
    Event.findById.mockResolvedValue({ _id: "event-123" });
    Booking.findOne.mockResolvedValue(null);
    Event.findByIdAndDelete.mockResolvedValue({ _id: "event-123" });

    const response = await request(app)
      .delete("/api/events/event-123")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Booking.findOne).toHaveBeenCalledWith({ event: "event-123" });
    expect(Event.findByIdAndDelete).toHaveBeenCalledWith("event-123");
  });

  test("prevents deleting an event referenced by a booking", async () => {
    Event.findById.mockResolvedValue({ _id: "event-123" });
    Booking.findOne.mockResolvedValue({ _id: "booking-123" });

    const response = await request(app)
      .delete("/api/events/event-123")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(Event.findByIdAndDelete).not.toHaveBeenCalled();
  });

  test("reports a missing event if it disappears before deletion completes", async () => {
    Event.findById.mockResolvedValue({ _id: "event-123" });
    Booking.findOne.mockResolvedValue(null);
    Event.findByIdAndDelete.mockResolvedValue(null);

    const response = await request(app)
      .delete("/api/events/event-123")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
  });

  test("returns a client error for an invalid event id", async () => {
    const castError = new Error("Cast to ObjectId failed");
    castError.name = "CastError";
    Event.findById.mockResolvedValue({ _id: "event-123" });
    Booking.findOne.mockResolvedValue(null);
    Event.findByIdAndDelete.mockRejectedValue(castError);

    const response = await request(app)
      .delete("/api/events/not-an-object-id")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid resource identifier.");
  });
});
