import Role from "../../models/Role.js";
import User from "../../models/User.js";
import { resolveRoleKey } from "../../middlewares/authMiddleware.js";

export const getRoles = async (req, res) => {
  try {
    const roles = await Role.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: roles,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

export const createRole = async (req, res) => {
  try {
    const { name, is_active } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: "Role name is required" });
    }

    const existingRole = await Role.findOne({ name });
    if (existingRole) {
      return res.status(409).json({ success: false, message: "Role already exists" });
    }

    const role = await Role.create({
      name,
      is_active: is_active !== undefined ? is_active : true,
    });

    res.status(201).json({
      success: true,
      message: "Role created successfully",
      data: role,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Something went wrong", error: error.message });
  }
};

export const updateRoleName = async (req, res) => {
  try {
    const role_id = req.body.role_id || req.params.role_id;
    const { name, is_active } = req.body;

    if (!role_id || !name) {
      return res.status(400).json({
        success: false,
        message: "role_id and name are required",
      });
    }

    const role = await Role.findById(role_id);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    const existingRole = await Role.findOne({
      name,
      _id: { $ne: role_id },
    });

    if (existingRole) {
      return res.status(409).json({
        success: false,
        message: "Role name already exists",
      });
    }

    role.name = name;
    if (is_active !== undefined) {
      role.is_active = is_active;
    }

    await role.save();

    res.status(200).json({
      success: true,
      message: "Role name updated successfully",
      data: role,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

export const deleteRole = async (req, res) => {
  try {
    const role_id = req.params.role_id || req.body.role_id;

    const role = await Role.findById(role_id);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    if (resolveRoleKey(role) === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super Administrator role cannot be deleted",
      });
    }

    // REMOVE role reference from users first
    await User.updateMany(
      { role_id: role._id },
      { $unset: { role_id: "" } }
    );

    // HARD DELETE ROLE
    await Role.deleteOne({ _id: role_id });

    res.status(200).json({
      success: true,
      message: "Role deleted successfully",
    });
  } catch (error) {
    console.error("deleteRole error:", error.message);
    res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

export const assignRoleToUser = async (req, res) => {
  try {
    const { user_id, role_id } = req.body;

    if (!user_id || !role_id) {
      return res.status(400).json({
        success: false,
        message: "user_id and role_id are required",
      });
    }

    const role = await Role.findById(role_id);
    if (!role || role.is_active === false) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid role_id" });
    }

    const user = await User.findById(user_id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    user.role_id = role._id;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Role assigned to user successfully",
      data: { user_id: user._id, role_id: role._id, role: role.name },
    });
  } catch (error) {
    console.error("assignRoleToUser error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};
