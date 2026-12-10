import { Router } from "express";
import mongoose from "mongoose";
import { acknowledgeIncident, getIncident, listIncidents, resolveIncident } from "../controllers/incidentController.js";

const router = Router();
router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Incident ID must be 24 hexadecimal characters." });
  }
  next();
});
router.get("/", listIncidents);
router.get("/:id", getIncident);
router.patch("/:id/acknowledge", acknowledgeIncident);
router.patch("/:id/resolve", resolveIncident);
export default router;
