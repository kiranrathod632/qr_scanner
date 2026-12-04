import express from "express";
import {
  assignRoleToUser,
  createRole,
  deleteRole,
  getRoles,
  updateRoleName,
} from "../../controllers/adminController/roleController.js";
import { protect } from "../../middlewares/authMiddleware.js";

const router = express.Router();

// Protect all role routes with Bearer token authentication
router.use(protect);

router.post("/add", createRole);
router.get("/list", getRoles);
router.post("/update", updateRoleName);
router.delete("/delete/:role_id", deleteRole);
router.post("/assign", assignRoleToUser);

export default router;
