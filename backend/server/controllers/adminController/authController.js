import User from "../../models/User.js";
import Role from "../../models/Role.js";
import { buildMobileQuery, createUserSafely } from "../../lib/roleScope.js";
import {
  ALL_PERMISSIONS,
  generateToken,
  resolveRoleKey,
  resolveUserPermissions,
} from "../../middlewares/authMiddleware.js";

/**
 * POST /api/admin/auth/register
 * Registers a Super Administrator account (creates only the Super Administrator role if missing)
 */
export const registerSuperAdmin = async (req, res) => {
  try {
    const {
      full_name,
      email,
      mobile_number,
      password,
      profile_pic,
      organizationName,
      city,
    } = req.body;

    if (!full_name || !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Full name is required",
      });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User with this email already exists",
      });
    }

    let superAdminRole = await Role.findOne({
      $or: [
        { key: "super_admin" },
        { name: /^super\s*admin(istrator)?$/i },
      ],
    });

    if (!superAdminRole) {
      superAdminRole = await Role.create({
        name: "Super Administrator",
        key: "super_admin",
        description: "System Super Administrator with full platform access",
        permissions: [...ALL_PERMISSIONS],
        hasCustomPermissions: true,
        is_system: true,
        is_active: true,
      });
    } else if (superAdminRole.is_active === false) {
      superAdminRole.is_active = true;
      await superAdminRole.save();
    }

    const user = await createUserSafely({
      full_name: full_name.trim(),
      email: normalizedEmail,
      mobile_number: mobile_number ? mobile_number.trim() : "",
      password,
      profile_pic: profile_pic || "",
      organizationName: organizationName ? organizationName.trim() : "RideTag HQ",
      city: city ? city.trim() : "",
      role_id: superAdminRole._id,
      twoFactorEnabled: true,
      is_active: true,
    });

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: "Super Admin registered successfully",
      data: {
        _id: user._id,
        full_name: user.full_name,
        email: user.email || "",
        mobile_number: user.mobile_number,
        profile_pic: user.profile_pic,
        organizationName: user.organizationName,
        city: user.city,
        role: {
          _id: superAdminRole._id,
          name: superAdminRole.name,
          key: superAdminRole.key || "super_admin",
        },
        roleKey: "super_admin",
        permissions: [...ALL_PERMISSIONS],
        is_active: user.is_active,
        token,
      },
    });
  } catch (error) {
    console.error("registerSuperAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/auth/login
 * Authenticates admin/staff/seller_admin/seller and returns user + roleKey + permissions
 */
export const adminLogin = async (req, res) => {
  try {
    const { email, password, mobile_number, phone, identifier } = req.body;
    const cleanEmail = String(email || "").trim();
    const cleanMobile = String(mobile_number || phone || "").trim();
    const rawIdentifier = String(identifier || "").trim();

    let query = null;
    if (cleanEmail && cleanEmail.includes("@")) {
      query = { email: cleanEmail.toLowerCase() };
    } else if (cleanMobile) {
      query = buildMobileQuery(cleanMobile);
    } else if (rawIdentifier) {
      query = rawIdentifier.includes("@")
        ? { email: rawIdentifier.toLowerCase() }
        : buildMobileQuery(rawIdentifier);
    } else if (cleanEmail) {
      query = buildMobileQuery(cleanEmail);
    }

    if (!query || !password) {
      return res.status(400).json({
        success: false,
        message: "Mobile number or email, and password are required",
      });
    }

    const user = await User.findOne(query)
      .select("+password")
      .populate("role_id", "name key permissions hasCustomPermissions is_active");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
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

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const roleKey = resolveRoleKey(user.role_id);
    if (roleKey === "customer") {
      return res.status(403).json({
        success: false,
        message: "Customer accounts do not have Admin Console access.",
      });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id);
    const permissions = resolveUserPermissions(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        _id: user._id,
        full_name: user.full_name,
        email: user.email || "",
        mobile_number: user.mobile_number,
        profile_pic: user.profile_pic,
        organizationName: user.organizationName || "",
        city: user.city || "",
        role: user.role_id,
        roleKey,
        permissions,
        is_active: user.is_active,
        token,
      },
    });
  } catch (error) {
    console.error("adminLogin error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/auth/me
 */
export const getMe = async (req, res) => {
  try {
    const user = req.user;
    return res.status(200).json({
      success: true,
      data: {
        _id: user._id,
        full_name: user.full_name,
        email: user.email || "",
        mobile_number: user.mobile_number,
        profile_pic: user.profile_pic,
        organizationName: user.organizationName || "",
        city: user.city || "",
        territory: user.territory || "",
        role: user.role_id,
        roleKey: req.roleKey,
        permissions: req.userPermissions,
        is_active: user.is_active,
      },
    });
  } catch (error) {
    console.error("getMe error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
      error: error.message,
    });
  }
};
