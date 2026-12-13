const request = require("supertest");
const app = require("../src/app");

describe("GET /api/health", () => {
  it("returns the API status and current database connection state", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        status: "ok",
        database: expect.stringMatching(/^(connected|disconnected)$/),
      })
    );
  });
});
