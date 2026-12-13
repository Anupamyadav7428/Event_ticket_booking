const dotenv = require("dotenv");

dotenv.config();

const port = Number.parseInt(process.env.PORT || "5000", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port between 1 and 65535.");
}

if (!process.env.MONGO_URI) {
  throw new Error("MONGO_URI is required. Add it to backend/.env before starting the API.");
}

module.exports = Object.freeze({
  port,
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
});
