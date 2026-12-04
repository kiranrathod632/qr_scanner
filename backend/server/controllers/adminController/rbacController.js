import User from "../../models/User.js";
import Role from "../../models/Role.js";
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  resolveRoleKey,
} from "../../middlewares/authMiddleware.js";
import { createUserSafely, formatDateTime } from "../../lib/roleScope.js";

const PERMISSION_MODULES = [
  { key: "dashboard", name: "Dashboard Overview" },
  { key: "qr_generate", name: "QR Generate & Batch Creation" },
  { key: "pricing", name: "Pricing & Plan Rates" },
  { key: "qr_assign", name: "Stock Allocation to Sellers" },
  { key: "sellers", name: "Seller Account Registration" },
  { key: "customers_vehicles", name: "Customer & Vehicle Profiles" },
  { key: "commissions", name: "Commission Payout Settlement" },
  { key: "gateways", name: "Telephony & API Gateways" },
  { key: "qr_inventory", name: "QR Inventory & Print Studio" },
  { key: "activity", name: "Scans, Alerts & Call Logs" },
  { key: "orders", name: "Seller Orders & Subscriptions" },
  { key: "users", name: "User Directory Access" },
  { key: "reports", name: "Sales Reports & Analytics" },
  { key: "roles", name: "Roles & Staff Access" },
  { key: "settings", name: "Templates & General Settings" },
];

/**
 * GET /api/admin/roles/staff
 */
export const getStaffUsers = async (req, res) => {
  try {
    const roles = await Role.find({ is_active: true }).sort({ createdAt: 1 });
    const staffRoleIds = roles
      .filter((r) => !["seller_admin", "seller", "customer"].includes(resolveRoleKey(r)))
      .map((r) => r._id);

    const staff = await User.find({ role_id: { $in: staffRoleIds } })
      .select("-password")
      .populate("role_id", "name key")
      .sort({ createdAt: -1 });

    const staffRoles = roles
      .filter((r) => !["seller_admin", "seller", "customer"].includes(resolveRoleKey(r)))
      .map((r) => ({ _id: r._id, name: r.name, key: resolveRoleKey(r) }));

    return res.status(200).json({
      success: true,
      data: {
        staff: staff.map((s) => {
          const roleKey = resolveRoleKey(s.role_id);
          return {
            _id: s._id,
            id: `STF-${String(s._id).slice(-4).toUpperCase()}`,
            name: s.full_name,
            email: s.email,
            role: s.role_id?.name || "Staff",
            role_id: s.role_id?._id || "",
            roleKey,
            isSuperAdmin: roleKey === "super_admin",
            phone: s.mobile_number || "—",
            twoFactorEnabled: Boolean(s.twoFactorEnabled),
            lastLogin: s.lastLogin ? formatDateTime(s.lastLogin) : "Never",
            status: s.is_active ? "Active" : "Blocked",
          };
        }),
        roles: staffRoles,
      },
    });
  } catch (error) {
    console.error("getStaffUsers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch staff users",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/roles/staff
 */
export const createStaffUser = async (req, res) => {
  try {
    const { name, email, phone, role_id, roleName, password, twoFactorEnabled } = req.body;
    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: "Full name, official email, and mobile phone are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "User with this email already exists",
      });
    }

    let role = null;
    if (role_id) {
      role = await Role.findById(role_id);
    } else if (roleName) {
      role = await Role.findOne({ name: new RegExp(`^${roleName.trim()}$`, "i") });
    }

    if (!role) {
      return res.status(400).json({
        success: false,
        message: "Valid permission role is required",
      });
    }

    const user = await createUserSafely({
      full_name: name.trim(),
      email: normalizedEmail,
      mobile_number: phone.trim(),
      password: password && password.length >= 6 ? password : "Password@123",
      role_id: role._id,
      twoFactorEnabled: twoFactorEnabled !== undefined ? Boolean(twoFactorEnabled) : true,
      is_active: true,
    });

    const roleKey = resolveRoleKey(role);

    return res.status(201).json({
      success: true,
      message: `Added ${user.full_name} as ${role.name}`,
      data: {
        _id: user._id,
        id: `STF-${String(user._id).slice(-4).toUpperCase()}`,
        name: user.full_name,
        email: user.email,
        role: role.name,
        role_id: role._id,
        roleKey,
        isSuperAdmin: roleKey === "super_admin",
        phone: user.mobile_number,
        twoFactorEnabled: user.twoFactorEnabled,
        lastLogin: "Never",
        status: "Active",
      },
    });
  } catch (error) {
    console.error("createStaffUser error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create staff user",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/roles/staff/:id
 */
export const updateStaffUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate("role_id", "name key");
    if (!user) {
      return res.status(404).json({ success: false, message: "Staff user not found" });
    }

    const isSuperAdmin = resolveRoleKey(user.role_id) === "super_admin";
    const { name, phone, role_id, twoFactorEnabled, is_active } = req.body;

    if (isSuperAdmin && is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Super Admin account cannot be deactivated",
      });
    }

    if (name !== undefined) user.full_name = name.trim();
    if (phone !== undefined) user.mobile_number = phone.trim();
    if (role_id && !isSuperAdmin) user.role_id = role_id;
    if (twoFactorEnabled !== undefined) user.twoFactorEnabled = Boolean(twoFactorEnabled);
    if (is_active !== undefined) user.is_active = Boolean(is_active);

    await user.save();
    return res.status(200).json({
      success: true,
      message: "Staff member updated",
      data: user,
    });
  } catch (error) {
    console.error("updateStaffUser error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update staff user",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/admin/roles/staff/:id
 */
export const deleteStaffUser = async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete your own active admin account",
      });
    }

    const user = await User.findById(req.params.id).populate("role_id", "name key");
    if (!user) {
      return res.status(404).json({ success: false, message: "Staff user not found" });
    }

    if (resolveRoleKey(user.role_id) === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin account cannot be deleted",
      });
    }

    await User.deleteOne({ _id: user._id });
    return res.status(200).json({ success: true, message: "Staff member deleted" });
  } catch (error) {
    console.error("deleteStaffUser error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete staff user",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/roles
 * Allows Super Admin to create a new Role dynamically
 */
export const createAdminRole = async (req, res) => {
  try {
    const { name, key, description, permissions } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Role name is required",
      });
    }

    const cleanName = name.trim();
    const existing = await Role.findOne({
      name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Role with this name already exists",
      });
    }

    const derivedKey = resolveRoleKey({ name: cleanName, key });
    const defaultPerms = DEFAULT_ROLE_PERMISSIONS[derivedKey] || ["dashboard"];
    const resolvedPerms = Array.isArray(permissions)
      ? permissions.filter((p) => ALL_PERMISSIONS.includes(p))
      : defaultPerms;

    if (!resolvedPerms.includes("dashboard") && derivedKey !== "customer") {
      resolvedPerms.unshift("dashboard");
    }

    const role = await Role.create({
      name: cleanName,
      key: derivedKey,
      description: (description || "").trim(),
      permissions: resolvedPerms,
      hasCustomPermissions: true,
      is_active: true,
    });

    return res.status(201).json({
      success: true,
      message: `Role '${role.name}' created successfully`,
      data: role,
    });
  } catch (error) {
    console.error("createAdminRole error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create role",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/roles/:id
 */
export const updateAdminRole = async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }

    const isSuperAdmin = resolveRoleKey(role) === "super_admin";
    const { name, description, is_active, permissions } = req.body;

    if (isSuperAdmin && is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Super Administrator role cannot be deactivated",
      });
    }

    if (name !== undefined && name.trim()) {
      const cleanName = name.trim();
      const dup = await Role.findOne({
        name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        _id: { $ne: role._id },
      });
      if (dup) {
        return res.status(409).json({ success: false, message: "Role name already exists" });
      }
      role.name = cleanName;
      if (!role.key) role.key = resolveRoleKey({ name: cleanName });
    }

    if (description !== undefined) role.description = description.trim();
    if (is_active !== undefined) role.is_active = Boolean(is_active);
    if (Array.isArray(permissions) && !isSuperAdmin) {
      role.permissions = permissions.filter((p) => ALL_PERMISSIONS.includes(p));
      role.hasCustomPermissions = true;
    }

    await role.save();
    return res.status(200).json({
      success: true,
      message: "Role updated successfully",
      data: role,
    });
  } catch (error) {
    console.error("updateAdminRole error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update role",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/admin/roles/:id
 */
export const deleteAdminRole = async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }

    if (resolveRoleKey(role) === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super Administrator role cannot be deleted",
      });
    }

    await User.updateMany({ role_id: role._id }, { $unset: { role_id: "" } });
    await Role.deleteOne({ _id: role._id });

    return res.status(200).json({
      success: true,
      message: `Role '${role.name}' deleted successfully`,
    });
  } catch (error) {
    console.error("deleteAdminRole error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete role",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/roles/matrix
 * Dynamically returns all roles currently in DB + all permission modules
 */
export const getPermissionMatrix = async (req, res) => {
  try {
    const roles = await Role.find().sort({ createdAt: 1 });
    const formattedRoles = roles.map((r) => {
      const k = resolveRoleKey(r);
      const isSuperAdmin = k === "super_admin";
      const perms = isSuperAdmin
        ? [...ALL_PERMISSIONS]
        : r.hasCustomPermissions
        ? r.permissions || []
        : r.permissions?.length > 0
        ? r.permissions
        : DEFAULT_ROLE_PERMISSIONS[k] || [];

      return {
        _id: r._id,
        name: r.name,
        key: k,
        description: r.description || "",
        is_active: r.is_active,
        isSuperAdmin,
        permissions: perms,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        modules: PERMISSION_MODULES,
        roles: formattedRoles,
      },
    });
  } catch (error) {
    console.error("getPermissionMatrix error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load permission matrix",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/roles/matrix
 * Supports dynamic { rolePermissions: { [roleId]: string[] } }
 */
export const updatePermissionMatrix = async (req, res) => {
  try {
    const { rolePermissions } = req.body;
    if (!rolePermissions || typeof rolePermissions !== "object") {
      return res.status(400).json({
        success: false,
        message: "rolePermissions object is required",
      });
    }

    for (const [roleId, perms] of Object.entries(rolePermissions)) {
      const role = await Role.findById(roleId);
      if (!role) continue;
      if (resolveRoleKey(role) === "super_admin") continue; // Super Admin always has all permissions

      const validPerms = Array.isArray(perms)
        ? perms.filter((p) => ALL_PERMISSIONS.includes(p))
        : [];
      role.permissions = validPerms;
      role.hasCustomPermissions = true;
      await role.save();
    }

    return res.status(200).json({
      success: true,
      message: "Role permissions matrix saved successfully!",
    });
  } catch (error) {
    console.error("updatePermissionMatrix error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update permission matrix",
      error: error.message,
    });
  }
};
