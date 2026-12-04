import express from "express";
import {
  registerUser,
  deleteUser,
  getUsers,
  loginUser,
  logoutUser,
} from "../controllers/UserController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Public auth routes
router.post("/login", loginUser);
router.post("/register", registerUser);
router.post("/logout", protect, logoutUser); 
router.post("/list", protect, getUsers);
router.delete("/delete", protect, deleteUser);

export default router;
