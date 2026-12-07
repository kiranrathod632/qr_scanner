import express from "express";
import {
  getPublicPlans,
  registerPublicCustomer,
} from "../controllers/PublicWebsiteController.js";

const router = express.Router();

// Public customer website endpoints (no auth required)
router.get("/plans", getPublicPlans);
router.post("/customer-register", registerPublicCustomer);

export default router;
