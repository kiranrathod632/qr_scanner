import express from "express";
import {
  getPublicScanInfo,
  triggerPublicScanCall,
} from "../controllers/ScanController.js";

const router = express.Router();

// Public QR scan & owner call/alert routes (no login required)
router.get("/:code", getPublicScanInfo);
router.post("/:code/notify", triggerPublicScanCall);

export default router;
