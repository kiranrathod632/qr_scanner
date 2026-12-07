import express from "express";
import {
  acknowledgeCustomerAlert,
  activateCustomerAccount,
  addCustomerVehicle,
  addPortalEmergencyContact,
  createCustomerDocument,
  deleteCustomerDocument,
  deleteCustomerVehicle,
  deletePortalEmergencyContact,
  downloadCustomerDocumentFile,
  forgotCustomerPassword,
  getCustomerDashboard,
  getCustomerDocuments,
  getCustomerMe,
  loginCustomerAccount,
  registerCustomerAccount,
  updateCustomerDocument,
  updateCustomerProfile,
  updateCustomerVehicle,
  updatePortalEmergencyContact,
  verifyPortalQrTag,
} from "../controllers/CustomerPortalController.js";
import { protectCustomer } from "../middlewares/customerAuthMiddleware.js";

const router = express.Router();

// Public Customer Portal auth & QR check routes
router.get("/verify-qr", verifyPortalQrTag);
router.post("/register", registerCustomerAccount);
router.post("/login", loginCustomerAccount);
router.post("/activate-account", activateCustomerAccount);
router.post("/forgot-password", forgotCustomerPassword);

// Protected Customer Portal routes
router.use(protectCustomer);

router.get("/me", getCustomerMe);
router.get("/dashboard", getCustomerDashboard);
router.put("/profile", updateCustomerProfile);

// Vehicles
router.post("/vehicles", addCustomerVehicle);
router.put("/vehicles/:vehicleId", updateCustomerVehicle);
router.delete("/vehicles/:vehicleId", deleteCustomerVehicle);

// Emergency Contacts
router.post("/emergency-contacts", addPortalEmergencyContact);
router.put("/emergency-contacts/:contactId", updatePortalEmergencyContact);
router.delete("/emergency-contacts/:contactId", deletePortalEmergencyContact);

// Documents (Bill, PUC, Insurance, RC/PVC, Driving License, etc.)
router.get("/documents", getCustomerDocuments);
router.post("/documents", createCustomerDocument);
router.put("/documents/:docId", updateCustomerDocument);
router.delete("/documents/:docId", deleteCustomerDocument);
router.get("/documents/:docId/file", downloadCustomerDocumentFile);

// Alert Notifications
router.patch("/alerts/:alertId/acknowledge", acknowledgeCustomerAlert);

export default router;
