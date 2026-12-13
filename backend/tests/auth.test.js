const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

jest.mock("../src/models/User", () => {
  const MockUser = jest.fn().mockImplementation(function UserDocument(data) {
    Object.assign(this, data);
    this._id = "created-user-id";
    this.save = jest.fn().mockResolvedValue(this);
  });
  MockUser.findOne = jest.fn();
  MockUser.findById = jest.fn();
  return MockUser;
});

const User = require("../src/models/User");
const app = require("../src/app");

describe("Authentication API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-tests";
    process.env.JWT_EXPIRES_IN = "1d";
  });

  describe("POST /api/auth/register", () => {
    test("creates a user with a hashed password and returns a token", async () => {
      User.findOne.mockResolvedValue(null);

      const response = await request(app).post("/api/auth/register").send({
        name: "Taylor User",
        email: "Taylor@example.com",
        password: "StrongPass123!",
      });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.user).toMatchObject({
        name: "Taylor User",
        email: "taylor@example.com",
        role: "user",
      });
      expect(response.body.user.password).toBeUndefined();
      expect(response.body.token).toBeTruthy();

      const savedUser = User.mock.instances[0];
      expect(savedUser.password).not.toBe("StrongPass123!");
      await expect(bcrypt.compare("StrongPass123!", savedUser.password)).resolves.toBe(true);
      expect(jwt.verify(response.body.token, process.env.JWT_SECRET).sub).toBeTruthy();
    });

    test("rejects invalid registration data", async () => {
      const response = await request(app).post("/api/auth/register").send({
        name: "T",
        email: "not-an-email",
        password: "short",
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    test("rejects email addresses longer than the model limit", async () => {
      const response = await request(app).post("/api/auth/register").send({
        name: "Taylor User",
        email: `${"a".repeat(249)}@x.com`,
        password: "StrongPass123!",
      });

      expect(response.status).toBe(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    test("rejects passwords that exceed bcrypt's UTF-8 byte limit", async () => {
      const response = await request(app).post("/api/auth/register").send({
        name: "Taylor User",
        email: "taylor@example.com",
        password: "🙂".repeat(19),
      });

      expect(response.status).toBe(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    test("rejects a request with no body", async () => {
      const response = await request(app).post("/api/auth/register");

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    test("rejects an email that is already registered", async () => {
      User.findOne.mockResolvedValue({ _id: "existing-user" });

      const response = await request(app).post("/api/auth/register").send({
        name: "Taylor User",
        email: "taylor@example.com",
        password: "StrongPass123!",
      });

      expect(response.status).toBe(409);
      expect(response.body.message).toMatch(/already registered/i);
    });

    test("does not allow clients to self-assign the admin role", async () => {
      User.findOne.mockResolvedValue(null);

      const response = await request(app).post("/api/auth/register").send({
        name: "Taylor User",
        email: "taylor@example.com",
        password: "StrongPass123!",
        role: "admin",
      });

      expect(response.status).toBe(201);
      expect(User.mock.instances[0].role).toBe("user");
    });
  });

  describe("POST /api/auth/login", () => {
    test("returns a signed token for valid credentials", async () => {
      const password = await bcrypt.hash("StrongPass123!", 10);
      User.findOne.mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: "user-123",
          name: "Taylor User",
          email: "taylor@example.com",
          password,
          role: "user",
        }),
      });

      const response = await request(app).post("/api/auth/login").send({
        email: "TAYLOR@example.com",
        password: "StrongPass123!",
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toBeTruthy();
      expect(response.body.user.password).toBeUndefined();
      expect(jwt.verify(response.body.token, process.env.JWT_SECRET)).toMatchObject({
        sub: "user-123",
        role: "user",
      });
    });

    test("rejects incorrect credentials without revealing which field failed", async () => {
      User.findOne.mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const response = await request(app).post("/api/auth/login").send({
        email: "taylor@example.com",
        password: "WrongPassword123!",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid email or password.");
    });

    test("rejects a request with no body", async () => {
      const response = await request(app).post("/api/auth/login");

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    test("rejects passwords that exceed bcrypt's UTF-8 byte limit", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: "taylor@example.com",
        password: "🙂".repeat(19),
      });

      expect(response.status).toBe(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });
  });

  describe("Protected identity endpoint", () => {
    test("rejects requests without a bearer token", async () => {
      const response = await request(app).get("/api/auth/me");
      expect(response.status).toBe(401);
    });

    test("returns the authenticated user's safe profile", async () => {
      const token = jwt.sign(
        { role: "user" },
        process.env.JWT_SECRET,
        { subject: "user-123", expiresIn: "1d" }
      );
      User.findById.mockResolvedValue({
        _id: "user-123",
        name: "Taylor User",
        email: "taylor@example.com",
        role: "user",
      });

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.user).toMatchObject({
        id: "user-123",
        name: "Taylor User",
        email: "taylor@example.com",
        role: "user",
      });
    });

    test("rejects an invalid bearer token", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid-token");

      expect(response.status).toBe(401);
    });

    test("rejects an expired bearer token", async () => {
      const token = jwt.sign(
        {},
        process.env.JWT_SECRET,
        { subject: "user-123", expiresIn: -1 }
      );

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(401);
    });

    test("passes database errors to the server error handler", async () => {
      const token = jwt.sign(
        {},
        process.env.JWT_SECRET,
        { subject: "user-123", expiresIn: "1d" }
      );
      User.findById.mockRejectedValue(new Error("database unavailable"));

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(500);
      expect(response.body.message).toBe("database unavailable");
    });
  });
});
