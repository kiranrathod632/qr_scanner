import express from "express";
import { protect, authorizePermission } from "../../middlewares/authMiddleware.js";
import {
  adminLogin,
  registerSuperAdmin,
  getMe,
} from "../../controllers/adminController/authController.js";
import { getDashboardSummary } from "../../controllers/adminController/dashboardController.js";
import {
  getBatches,
  createBatch,
  getBatchTags,
  exportBatchCsv,
  getAllocations,
  createAllocation,
  getInventory,
  updateTagStatus,
  updateTagPayment,
  activateTag,
  bulkActivateTags,
  bulkUpdateTagStatus,
  exportInventoryCsv,
} from "../../controllers/adminController/qrController.js";
import {
  getPlans,
  createPlan,
  updatePlan,
  togglePlanStatus,
  deletePlan,
} from "../../controllers/adminController/pricingController.js";
import {
  getAllUsers,
  toggleUserStatus,
  getSellerAdmins,
  createSellerAdmin,
  updateSellerAdmin,
  deleteSellerAdmin,
  getSellerAdminDetails,
  sellQrToSellerAdmin,
  recordSellerAdminPayment,
  getSellers,
  createSeller,
  updateSeller,
  deleteSeller,
  getSellerDetails,
  markSellerTagsPaid,
  activateSellerPaidTags,
  getCustomerFormOptions,
  verifyCustomerQr,
  linkQrToCustomer,
  addCustomerEmergencyContact,
  deleteCustomerEmergencyContact,
  createAdminCustomer,
  getAdminCustomers,
  toggleCustomerStatus,
  getCustomerDetails,
} from "../../controllers/adminController/userAdminController.js";
import {
  getAdminVehicles,
  getAdminEmergencyContacts,
} from "../../controllers/adminController/vehicleAdminController.js";
import {
  getScanHistory,
  exportScansCsv,
  getAlertsLog,
  getCallRecords,
} from "../../controllers/adminController/activityController.js";
import {
  getSellerOrders,
  createSellerOrder,
  approveSellerOrder,
  rejectSellerOrder,
  updateSellerOrder,
  getSubscriptions,
  getCommissions,
  processCommissionPayout,
} from "../../controllers/adminController/billingController.js";
import {
  getStaffUsers,
  createStaffUser,
  updateStaffUser,
  deleteStaffUser,
  createAdminRole,
  updateAdminRole,
  deleteAdminRole,
  getPermissionMatrix,
  updatePermissionMatrix,
} from "../../controllers/adminController/rbacController.js";
import {
  getSalesReports,
  exportSalesCsv,
  getAnalytics,
} from "../../controllers/adminController/reportsController.js";
import {
  getGateways,
  updateGateways,
  getTemplates,
  updateTemplate,
  getGeneralSettings,
  updateGeneralSettings,
} from "../../controllers/adminController/settingsController.js";

const router = express.Router();

// Public Admin Auth Routes
router.post("/auth/register", registerSuperAdmin);
router.post("/auth/register-super-admin", registerSuperAdmin);
router.post("/auth/login", adminLogin);

// All routes below require valid JWT Bearer token
router.use(protect);

// Current logged-in user + resolved role & permissions
router.get("/auth/me", getMe);

// 1. Dashboard
router.get("/dashboard/summary", authorizePermission("dashboard"), getDashboardSummary);

// 2. Master Management: QR Generate & Pricing
router.get("/qr/batches", authorizePermission("qr_generate", "qr_inventory"), getBatches);
router.post("/qr/batches", authorizePermission("qr_generate"), createBatch);
router.get("/qr/batches/:batchId/tags", authorizePermission("qr_generate", "qr_inventory"), getBatchTags);
router.get("/qr/batches/:batchId/export", authorizePermission("qr_generate", "qr_inventory"), exportBatchCsv);

router.get("/plans", authorizePermission("pricing", "orders", "dashboard"), getPlans);
router.post("/plans", authorizePermission("pricing"), createPlan);
router.put("/plans/:id", authorizePermission("pricing"), updatePlan);
router.patch("/plans/:id/toggle", authorizePermission("pricing"), togglePlanStatus);
router.delete("/plans/:id", authorizePermission("pricing"), deletePlan);

// 3. User Management
router.get("/users", authorizePermission("users"), getAllUsers);
router.patch("/users/:id/status", authorizePermission("users"), toggleUserStatus);

router.get("/seller-admins", authorizePermission("users", "sellers"), getSellerAdmins);
router.post("/seller-admins", authorizePermission("users", "sellers"), createSellerAdmin);
router.get("/seller-admins/:id/details", authorizePermission("users", "sellers"), getSellerAdminDetails);
router.post("/seller-admins/:id/sell-qr", authorizePermission("users", "sellers", "qr_assign"), sellQrToSellerAdmin);
router.post("/seller-admins/:id/orders/:orderId/payment", authorizePermission("users", "sellers", "orders"), recordSellerAdminPayment);
router.put("/seller-admins/:id", authorizePermission("users", "sellers"), updateSellerAdmin);
router.delete("/seller-admins/:id", authorizePermission("users", "sellers"), deleteSellerAdmin);

router.get("/sellers", authorizePermission("sellers", "users"), getSellers);
router.post("/sellers", authorizePermission("sellers"), createSeller);
router.get("/sellers/:id/details", authorizePermission("sellers", "users", "qr_inventory"), getSellerDetails);
router.post("/sellers/:id/mark-paid", authorizePermission("sellers", "qr_inventory", "orders"), markSellerTagsPaid);
router.post("/sellers/:id/activate-paid", authorizePermission("sellers", "qr_inventory"), activateSellerPaidTags);
router.put("/sellers/:id", authorizePermission("sellers"), updateSeller);
router.delete("/sellers/:id", authorizePermission("sellers"), deleteSeller);

router.get("/customers/form-options", authorizePermission("customers_vehicles", "users"), getCustomerFormOptions);
router.get("/customers/verify-qr", authorizePermission("customers_vehicles", "users"), verifyCustomerQr);
router.get("/customers", authorizePermission("customers_vehicles", "users"), getAdminCustomers);
router.post("/customers", authorizePermission("customers_vehicles", "users"), createAdminCustomer);
router.post("/customers/:id/link-qr", authorizePermission("customers_vehicles", "users"), linkQrToCustomer);
router.post("/customers/:id/emergency-contacts", authorizePermission("customers_vehicles", "users"), addCustomerEmergencyContact);
router.delete("/customers/:id/emergency-contacts/:contactId", authorizePermission("customers_vehicles", "users"), deleteCustomerEmergencyContact);
router.get("/customers/:id/details", authorizePermission("customers_vehicles", "users"), getCustomerDetails);
router.patch("/customers/:id/status", authorizePermission("customers_vehicles", "users"), toggleCustomerStatus);

// 4. QR Operations
router.get("/qr/allocations", authorizePermission("qr_assign"), getAllocations);
router.post("/qr/allocations", authorizePermission("qr_assign"), createAllocation);
router.get("/qr/inventory", authorizePermission("qr_inventory"), getInventory);
router.post("/qr/inventory/bulk-activate", authorizePermission("qr_inventory"), bulkActivateTags);
router.post("/qr/inventory/bulk-status", authorizePermission("qr_inventory"), bulkUpdateTagStatus);
router.patch("/qr/inventory/:id/status", authorizePermission("qr_inventory"), updateTagStatus);
router.patch("/qr/inventory/:id/payment", authorizePermission("qr_inventory", "sellers", "orders"), updateTagPayment);
router.post("/qr/inventory/:id/activate", authorizePermission("qr_inventory", "sellers"), activateTag);
router.get("/qr/inventory/export", authorizePermission("qr_inventory"), exportInventoryCsv);

// 5. Vehicle Management
router.get("/vehicles", authorizePermission("customers_vehicles"), getAdminVehicles);
router.get("/emergency-contacts", authorizePermission("customers_vehicles"), getAdminEmergencyContacts);

// 6. Scans & Alerts
router.get("/activity/scans", authorizePermission("activity"), getScanHistory);
router.get("/activity/scans/export", authorizePermission("activity"), exportScansCsv);
router.get("/activity/alerts", authorizePermission("activity"), getAlertsLog);
router.get("/activity/calls", authorizePermission("activity"), getCallRecords);

// 7. Orders & Billing
router.get("/billing/orders", authorizePermission("orders"), getSellerOrders);
router.post("/billing/orders", authorizePermission("orders"), createSellerOrder);
router.post("/billing/orders/:id/approve", authorizePermission("orders"), approveSellerOrder);
router.post("/billing/orders/:id/reject", authorizePermission("orders"), rejectSellerOrder);
router.patch("/billing/orders/:id", authorizePermission("orders"), updateSellerOrder);
router.get("/billing/subscriptions", authorizePermission("orders"), getSubscriptions);
router.get("/billing/commissions", authorizePermission("commissions"), getCommissions);
router.post("/billing/commissions/payout", authorizePermission("commissions"), processCommissionPayout);

// 8. Roles & Permissions
router.post("/roles", authorizePermission("roles"), createAdminRole);
router.put("/roles/:id", authorizePermission("roles"), updateAdminRole);
router.delete("/roles/:id", authorizePermission("roles"), deleteAdminRole);
router.get("/roles/staff", authorizePermission("roles"), getStaffUsers);
router.post("/roles/staff", authorizePermission("roles"), createStaffUser);
router.put("/roles/staff/:id", authorizePermission("roles"), updateStaffUser);
router.delete("/roles/staff/:id", authorizePermission("roles"), deleteStaffUser);
router.get("/roles/matrix", authorizePermission("roles"), getPermissionMatrix);
router.put("/roles/matrix", authorizePermission("roles"), updatePermissionMatrix);

// 9. Reports & Analytics
router.get("/reports/sales", authorizePermission("reports"), getSalesReports);
router.get("/reports/sales/export", authorizePermission("reports"), exportSalesCsv);
router.get("/reports/analytics", authorizePermission("reports"), getAnalytics);

// 10. System Settings
router.get("/settings/gateways", authorizePermission("gateways"), getGateways);
router.put("/settings/gateways", authorizePermission("gateways"), updateGateways);
router.get("/settings/templates", authorizePermission("settings"), getTemplates);
router.put("/settings/templates/:id", authorizePermission("settings"), updateTemplate);
router.get("/settings/general", authorizePermission("settings"), getGeneralSettings);
router.put("/settings/general", authorizePermission("settings"), updateGeneralSettings);

export default router;
