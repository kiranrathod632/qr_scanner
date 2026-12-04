import express from "express";
import {
  createVehicle,
  deleteVehicle,
  getVehicleById,
  getVehicleByQRCode,
  getVehicles,
  updateVehicle,
} from "../controllers/VehicleController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

// QR scan lookup (Public / emergency access)
router.get("/qr/:qr_code", getVehicleByQRCode);

// Protected vehicle management routes
router.post("/add", protect, createVehicle);
router.get("/list", protect, getVehicles);
router.get("/:vehicle_id", protect, getVehicleById);
router.post("/update", protect, updateVehicle);
router.put("/update/:vehicle_id", protect, updateVehicle);
router.delete("/delete/:vehicle_id", protect, deleteVehicle);
router.delete("/delete", protect, deleteVehicle);

export default router;
