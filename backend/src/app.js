const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const mongoose = require("mongoose");

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

app.get("/api/health", (_req, res) => {
  const database = mongoose.connection.readyState === 1 ? "connected" : "disconnected";

  res.status(200).json({
    status: "ok",
    database,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/events", require("./routes/eventRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "The requested resource was not found.",
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  const isCastError = error.name === "CastError";
  const statusCode = error.statusCode || error.status || (isCastError ? 400 : 500);

  res.status(statusCode).json({
    success: false,
    message: isCastError
      ? "Invalid resource identifier."
      : statusCode >= 500 && process.env.NODE_ENV === "production"
        ? "An unexpected error occurred."
        : error.message,
  });
});

module.exports = app;
