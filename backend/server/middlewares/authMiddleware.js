import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import User from "../models/User.js";

dotenv.config();

const getJwtSecret = () => process.env.JWT_SECRET || "your_jwt_secret_key_here";
const getJwtExpire = () => process.env.JWT_EXPIRE || "30d";

/**
 * Generate JWT token for an authenticated user
 */
export const generateToken = (userId) => {
  return jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: getJwtExpire(),
  });
};

export const ALL_PERMISSIONS = [
  "dashboard",
  "qr_generate",
  "pricing",
  "users",
  "sellers",
  "qr_assign",
  "qr_inventory",
  "customers_vehicles",
  "activity",
  "orders",
  "commissions",
  "roles",
  "reports",
  "gateways",
  "settings",
];

export const DEFAULT_ROLE_PERMISSIONS = {
  super_admin: [...ALL_PERMISSIONS],
  ops_manager: [
    "dashboard",
    "qr_generate",
    "qr_assign",
    "qr_inventory",
    "sellers",
    "customers_vehicles",
    "activity",
    "orders",
    "reports",
  ],
  support_lead: [
    "dashboard",
    "sellers",
    "customers_vehicles",
    "activity",
  ],
  finance: [
    "dashboard",
    "pricing",
    "orders",
    "commissions",
    "reports",
  ],
  seller_admin: [
    "dashboard",
    "sellers",
    "qr_assign",
    "qr_inventory",
    "customers_vehicles",
    "activity",
    "orders",
    "commissions",
    "reports",
  ],
  seller: [
    "dashboard",
    "qr_inventory",
    "customers_vehicles",
    "activity",
    "orders",
    "commissions",
  ],
  customer: [],
};

export const resolveRoleKey = (role) => {
  if (!role) return "";
  if (role.key) return role.key.toLowerCase().trim();
  const normalized = (role.name || "").toLowerCase().trim();
  if (
    ["superadmin", "super admin", "super administrator", "super_admin", "admin"].includes(normalized)
  ) {
    return "super_admin";
  }
  if (
    ["operations & warehouse manager", "operations manager", "ops manager", "ops_manager"].includes(normalized)
  ) {
    return "ops_manager";
  }
  if (["customer support lead", "support lead", "support_lead"].includes(normalized)) {
    return "support_lead";
  }
  if (["accounts & finance", "finance", "accounts"].includes(normalized)) {
    return "finance";
  }
  if (["seller admin", "seller_admin", "distributor"].includes(normalized)) {
    return "seller_admin";
  }
  if (["seller", "retail seller", "dealer"].includes(normalized)) {
    return "seller";
  }
  if (normalized === "customer") {
    return "customer";
  }
  return normalized.replace(/[^a-z0-9]+/g, "_");
};

export const resolveUserPermissions = (user) => {
  if (!user || !user.role_id) return [];
  const role = user.role_id;
  const roleKey = resolveRoleKey(role);
  if (roleKey === "super_admin") return [...ALL_PERMISSIONS];
  if (role.hasCustomPermissions) return Array.isArray(role.permissions) ? role.permissions : [];
  if (Array.isArray(role.permissions) && role.permissions.length > 0) return role.permissions;
  return DEFAULT_ROLE_PERMISSIONS[roleKey] || [];
};

/**
 * Middleware to protect routes using Bearer token
 */
export const protect = async (req, res, next) => {
  let token;

  try {
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, no token provided",
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());

    const user = await User.findById(decoded.id)
      .select("-password")
      .populate("role_id", "name key permissions hasCustomPermissions is_active");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found or token is invalid",
      });
    }

    if (user.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "User account is deactivated. Please contact administrator.",
      });
    }

    if (user.role_id && user.role_id.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Assigned role is deactivated. Please contact administrator.",
      });
    }

    req.user = user;
    req.roleKey = resolveRoleKey(user.role_id);
    req.userPermissions = resolveUserPermissions(user);
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token has expired, please log in again",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Not authorized, token invalid",
      error: error.message,
    });
  }
};

export const authorizeRoles = (...allowedKeys) => {
  return (req, res, next) => {
    const roleKey = req.roleKey || resolveRoleKey(req.user?.role_id);
    if (roleKey === "super_admin" || allowedKeys.includes(roleKey)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: "Forbidden: insufficient role privileges",
    });
  };
};

export const authorizePermission = (...requiredPermissions) => {
  return (req, res, next) => {
    const roleKey = req.roleKey || resolveRoleKey(req.user?.role_id);
    if (roleKey === "super_admin") {
      return next();
    }
    const userPerms = req.userPermissions || resolveUserPermissions(req.user);
    const allowed = requiredPermissions.some((perm) => userPerms.includes(perm));
    if (allowed) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: `Forbidden: missing required permission (${requiredPermissions.join(" or ")})`,
    });
  };
};

export const protectRoute = protect;
