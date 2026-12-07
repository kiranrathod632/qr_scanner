import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import Customer from "../models/Customer.js";

dotenv.config();

const getJwtSecret = () => process.env.JWT_SECRET || "your_jwt_secret_key_here";
const getJwtExpire = () => process.env.JWT_EXPIRE || "30d";

/**
 * Generate JWT token specifically scoped to a Customer portal session.
 */
export const generateCustomerToken = (customerId) => {
  return jwt.sign({ id: customerId, type: "customer" }, getJwtSecret(), {
    expiresIn: getJwtExpire(),
  });
};

/**
 * Middleware to protect Customer Portal routes using Bearer token.
 */
export const protectCustomer = async (req, res, next) => {
  let token = "";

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
        message: "Not authorized, no customer token provided",
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || decoded.type !== "customer" || !decoded.id) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, invalid customer token",
      });
    }

    const customer = await Customer.findById(decoded.id)
      .select("-password")
      .populate("role_id", "name key");

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: "Customer account not found or token is invalid",
      });
    }

    if (customer.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Customer account is blocked. Please contact support.",
      });
    }

    req.customer = customer;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired, please sign in again",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Not authorized, token invalid",
      error: error.message,
    });
  }
};
