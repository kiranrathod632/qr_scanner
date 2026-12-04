import express from "express";
import {
  createCustomer,
  deleteCustomer,
  getCustomerById,
  getCustomerByQRCode,
  getCustomers,
  updateCustomer,
} from "../controllers/CustomerController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

// QR code lookup (emergency scan)
router.get("/qr/:qr_code", getCustomerByQRCode);

// Protected routes
router.post("/add", protect, createCustomer);
router.get("/list", protect, getCustomers);
router.get("/:customer_id", protect, getCustomerById);
router.post("/update", protect, updateCustomer);
router.put("/update/:customer_id", protect, updateCustomer);
router.delete("/delete/:customer_id", protect, deleteCustomer);
router.delete("/delete", protect, deleteCustomer);

export default router;
