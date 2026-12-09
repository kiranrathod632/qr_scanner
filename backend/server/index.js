import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import dns from "node:dns";
import { connectDB } from "./lib/db.js";
import RoleRoutes from "./routes/Admin/role.js";
import UserRoutes from "./routes/user.js";
import CustomerRoutes from "./routes/customer.js";
import VehicleRoutes from "./routes/vehicle.js";
import EmergencyContactRoutes from "./routes/emergencyContact.js";
import ScanRoutes from "./routes/scan.js";
import PublicRoutes from "./routes/public.js";
import AdminRoutes from "./routes/Admin/index.js";
import CustomerPortalRoutes from "./routes/customerPortal.js";
import { ensureDefaults } from "./seed/initDefaults.js";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";

dotenv.config();

const app = express();
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const defaultOrigins = [
  "http://localhost:5175",
  "http://localhost:5176",
  "http://127.0.0.1:5175",
  "http://127.0.0.1:5176",
];

const envOrigins = [
  process.env.ADMIN_PANEL_URL,
  process.env.ADMIN_FRONTEND_URL,
  process.env.WEBSITE_URL,
  process.env.CUSTOMER_FRONTEND_URL,
  process.env.FRONTEND_URL,
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : []),
]
  .map((value) => (value || "").trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: true, limit: "12mb" }));

// Health Check (Public)
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "QR Vehicle Scanner Backend API is running smoothly.",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "QR Vehicle Scanner Backend API is running smoothly.",
  });
});

// API Routes
app.use("/api/role", RoleRoutes);
app.use("/api/user", UserRoutes);
app.use("/api/customer", CustomerRoutes);
app.use("/api/vehicle", VehicleRoutes);
app.use("/api/emergency-contact", EmergencyContactRoutes);
app.use("/api/scan", ScanRoutes);
app.use("/api/public", PublicRoutes);
app.use("/api/admin", AdminRoutes);
app.use("/api/customer-portal", CustomerPortalRoutes);

// Error Handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    await ensureDefaults();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();

export default app;
