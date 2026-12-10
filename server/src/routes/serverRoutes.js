import { Router } from "express";
import mongoose from "mongoose";
import { latestMetrics, metricsHistory, requireMetricsServer } from "../controllers/metricsController.js";
import {
  createServer, deleteServer, getServer, listServers, updateServer, validateServerBody,
} from "../controllers/serverController.js";

const router = Router();

router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Server ID must be 24 hexadecimal characters." });
  }
  next();
});

router.route("/").get(listServers).post(validateServerBody, createServer);
router.get("/:id/metrics/latest", requireMetricsServer, latestMetrics);
router.get("/:id/metrics/history", requireMetricsServer, metricsHistory);
router.route("/:id").get(getServer).patch(validateServerBody, updateServer).delete(deleteServer);

export default router;
