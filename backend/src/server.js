const config = require("./config/env");
const mongoose = require("mongoose");

const app = require("./app");
const connectDB = require("./config/db");

async function startServer() {
  await connectDB(config.mongoUri);

  const server = app.listen(config.port, () => {
    console.log(`API server listening on port ${config.port} (${config.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Closing the API server...`);

    server.close(async () => {
      try {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
        process.exit(0);
      } catch (error) {
        console.error("Error while closing MongoDB:", error.message);
        process.exit(1);
      }
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start the API:", error.message);
    process.exitCode = 1;
  });
}

module.exports = startServer;
