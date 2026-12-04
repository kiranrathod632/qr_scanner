import express from "express";
import {
  createEmergencyContact,
  deleteEmergencyContact,
  getEmergencyContactById,
  getEmergencyContacts,
  updateEmergencyContact,
} from "../controllers/EmergencyContactController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Protected emergency contact management routes
router.post("/add", protect, createEmergencyContact);
router.get("/list", protect, getEmergencyContacts);
router.get("/:contact_id", protect, getEmergencyContactById);
router.post("/update", protect, updateEmergencyContact);
router.put("/update/:contact_id", protect, updateEmergencyContact);
router.delete("/delete/:contact_id", protect, deleteEmergencyContact);
router.delete("/delete", protect, deleteEmergencyContact);

export default router;
