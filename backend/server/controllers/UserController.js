import User from "../models/User.js";
import Role from "../models/Role.js";
import { generateToken, resolveRoleKey } from "../middlewares/authMiddleware.js";

export const loginUser = async (req, res) => {
  try {
    const { email, password, mobile_number } = req.body;

    if ((!email && !mobile_number) || !password) {
      return res.status(400).json({
        success: false,
        message: "Email or mobile number, and password are required",
      });
    }

    // Find user by email or mobile number and include password
    const query = email ? { email: email.toLowerCase().trim() } : { mobile_number: mobile_number.trim() };
    const user = await User.findOne(query).select("+password").populate("role_id", "name");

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

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        _id: user._id,
        full_name: user.full_name,
        email: user.email,
        mobile_number: user.mobile_number,
        profile_pic: user.profile_pic,
        role: user.role_id,
        is_active: user.is_active,
        token,
      },
    });
  } catch (error) {
    console.error("loginUser error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};


export const registerUser = async (req, res) => {
  try {
    const {
      full_name,
      email,
      mobile_number,
      password,
      role_id,
      profile_pic,
      is_active,
    } = req.body;

    // if (full_name) {
    //   return res.status(400).json({
    //     success: false,
    //     message: "full_name is required",
    //   });
    // }

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Password is required",
      });
    }

    if (password.length < 6) {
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

    if (role_id) {
      const roleExists = await Role.findById(role_id);
      if (!roleExists) {
        return res.status(400).json({
          success: false,
          message: "Specified role does not exist",
        });
      }
    }

    const resolvedFullName = (full_name ).trim();

    const user = await User.create({
      full_name: resolvedFullName,
      email: normalizedEmail,
      mobile_number: mobile_number ? mobile_number.trim() : "",
      password,
      role_id: role_id || null,
      profile_pic: profile_pic || "",
      is_active: is_active !== undefined ? is_active : true,
    });

    const populatedUser = await User.findById(user._id)
      .select("-password")
      .populate("role_id", "name");

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      data: populatedUser,
    });
  } catch (error) {
    console.error("createUser error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};


export const logoutUser = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    console.error("logoutUser error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};


export const getUsers = async (req, res) => {
  try {
    const { user_id, role_id, search } = req.body;

    // Case 1: Get single user by user_id
    if (user_id) {
      const user = await User.findById(user_id)
        .select("-password")
        .populate("role_id", "name");

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "User fetched successfully",
        data: user,
      });
    }

    // Case 2: Get users by role_id or all users
    const query = {};

    if (role_id) {
      query.role_id = role_id;
    }

    // Optional search
    if (search?.trim()) {
      query.$or = [
        { name: { $regex: search.trim(), $options: "i" } },
        { full_name: { $regex: search.trim(), $options: "i" } },
        { email: { $regex: search.trim(), $options: "i" } },
        { mobile_number: { $regex: search.trim(), $options: "i" } },
      ];
    }

    const users = await User.find(query)
      .select("-password")
      .populate("role_id", "name")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      total: users.length,
      data: users,
    });

  } catch (error) {
    console.error("getUsers error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};


export const deleteUser = async (req, res) => {
  try {
    const userId = req.params.user_id || req.params.id || req.body.user_id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "user_id is required",
      });
    }

    const user = await User.findById(userId).populate("role_id", "name key");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (resolveRoleKey(user.role_id) === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin account cannot be deleted",
      });
    }

    await User.deleteOne({ _id: userId });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("deleteUser error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};
