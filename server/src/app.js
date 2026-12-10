
import express from "express";
import cors from "cors";
import serverRoutes from "./routes/serverRoutes.js";
import incidentRoutes from "./routes/incidentRoutes.js";
import { handleIncidentError } from "./controllers/incidentController.js";
import { handleServerError } from "./controllers/serverController.js";

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL,
}));

app.use(express.json());
app.use("/api/servers", serverRoutes, handleServerError);
app.use("/api/incidents", incidentRoutes, handleIncidentError);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CloudOps Sentinel API is running!"
  });
});

export default app;
