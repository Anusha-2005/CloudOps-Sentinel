
import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";
import mongoose from "mongoose";
import { startMetricsCollector } from "./services/metricsCollector.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    const listener = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      if (process.env.METRICS_SIMULATION_ENABLED === "true") {
        const stop = startMetricsCollector();
        async function shutdown() {
          process.off("SIGINT", shutdown);
          process.off("SIGTERM", shutdown);
          const closed = new Promise(resolve => listener.close(resolve));
          await Promise.all([stop(), closed]);
          await mongoose.disconnect();
        }
        process.once("SIGINT", shutdown);
        process.once("SIGTERM", shutdown);
      }
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
