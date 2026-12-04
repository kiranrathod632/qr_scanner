import dotenv from "dotenv";
import crypto from "node:crypto";
import { connectDB } from "../lib/db.js";
import { ensureDefaults } from "./initDefaults.js";
import Role from "../models/Role.js";
import User from "../models/User.js";
import Customer from "../models/Customer.js";
import Vehicle from "../models/Vehicle.js";
import EmergencyContact from "../models/EmergencyContact.js";
import QRBatch from "../models/QRBatch.js";
import QRTag from "../models/QRTag.js";
import QRAllocation from "../models/QRAllocation.js";
import SellerOrder from "../models/SellerOrder.js";
import Subscription from "../models/Subscription.js";
import PricingPlan from "../models/PricingPlan.js";
import ScanLog from "../models/ScanLog.js";
import AlertLog from "../models/AlertLog.js";
import CallRecord from "../models/CallRecord.js";

dotenv.config();

const seedDemoData = async () => {
  await connectDB();
  await ensureDefaults();

  const [opsRole, supportRole, financeRole, sellerAdminRole, sellerRole, superAdminRole] =
    await Promise.all([
      Role.findOne({ key: "ops_manager" }),
      Role.findOne({ key: "support_lead" }),
      Role.findOne({ key: "finance" }),
      Role.findOne({ key: "seller_admin" }),
      Role.findOne({ key: "seller" }),
      Role.findOne({ key: "super_admin" }),
    ]);

  const superAdmin = await User.findOne({ role_id: superAdminRole._id });

  const ensureUser = async (payload) => {
    const existing = await User.findOne({ email: payload.email.toLowerCase() });
    if (existing) return existing;
    return await User.create(payload);
  };

  // Staff Users
  await ensureUser({
    full_name: "Priyanka Sen",
    email: "priyanka.ops@ridetag.in",
    mobile_number: "+91 98200 00002",
    password: "Password@123",
    role_id: opsRole._id,
    organizationName: "RideTag Operations",
    city: "Mumbai, MH",
    twoFactorEnabled: true,
  });

  await ensureUser({
    full_name: "Rahul Joshi",
    email: "rahul.support@ridetag.in",
    mobile_number: "+91 98200 00003",
    password: "Password@123",
    role_id: supportRole._id,
    organizationName: "RideTag Support",
    city: "Pune, MH",
    twoFactorEnabled: false,
  });

  await ensureUser({
    full_name: "Meera Nair",
    email: "meera.finance@ridetag.in",
    mobile_number: "+91 98200 00004",
    password: "Password@123",
    role_id: financeRole._id,
    organizationName: "RideTag Finance",
    city: "Mumbai, MH",
    twoFactorEnabled: true,
  });

  // Seller Admins
  const saMetro = await ensureUser({
    full_name: "Rajesh Sharma",
    email: "rajesh.metro@gmail.com",
    mobile_number: "+91 98201 12345",
    password: "Password@123",
    role_id: sellerAdminRole._id,
    organizationName: "Metro Auto Distributors",
    territory: "Mumbai & Thane",
    city: "Mumbai, MH",
    allocatedQuota: 2500,
  });

  const saNorth = await ensureUser({
    full_name: "Sunil Aggarwal",
    email: "sunil@northzonehub.com",
    mobile_number: "+91 99110 99881",
    password: "Password@123",
    role_id: sellerAdminRole._id,
    organizationName: "North Zone Fleet Hub",
    territory: "Delhi NCR & Noida",
    city: "Delhi NCR",
    allocatedQuota: 3000,
  });

  // Sellers
  const selPatil = await ensureUser({
    full_name: "Vikas Patil",
    email: "vikas.patil@autocare.in",
    mobile_number: "+91 98334 56789",
    password: "Password@123",
    role_id: sellerRole._id,
    organizationName: "Patil Car Accessories & Spares",
    city: "Pune (FC Road)",
    parentUserId: saMetro._id,
    upiId: "patilaccessories@okhdfcbank",
  });

  const selApex = await ensureUser({
    full_name: "Suresh Raina",
    email: "suresh.raina@apexdelhi.in",
    mobile_number: "+91 99100 88223",
    password: "Password@123",
    role_id: sellerRole._id,
    organizationName: "Apex Detailing & Sun Films",
    city: "Delhi (Lajpat Nagar)",
    parentUserId: saNorth._id,
    upiId: "suresh.raina@okicici",
  });

  // QR Batch + Tags if none exist
  if ((await QRBatch.countDocuments()) === 0) {
    const batch = await QRBatch.create({
      batchCode: "BCH-2026-01",
      title: "Batch Pack 01",
      prefix: "RT",
      startNum: 10001,
      endNum: 10025,
      quantity: 25,
      status: "Ready in Warehouse",
      generatedBy: superAdmin._id,
    });

    const tags = [];
    for (let s = 10001; s <= 10025; s++) {
      const tagCode = `RT-${s}`;
      tags.push({
        tagCode,
        serialNumber: s,
        batchName: batch.title,
        batchNumber: batch.batchCode,
        batch_id: batch._id,
        qrToken: crypto.randomBytes(12).toString("hex"),
        qrUrl: `https://ridetag.in/scan/${tagCode}`,
        generatedBy: superAdmin._id,
        assignedTo: s <= 10010 ? selPatil._id : s <= 10018 ? selApex._id : null,
        assignedToName:
          s <= 10010
            ? selPatil.organizationName
            : s <= 10018
            ? selApex.organizationName
            : "Main Warehouse",
        status: s <= 10018 ? "with_seller" : "available",
      });
    }
    await QRTag.insertMany(tags);

    await QRAllocation.create({
      allocationCode: "ALC-2026-01",
      assigneeType: "seller",
      assigneeId: selPatil._id,
      assigneeName: selPatil.organizationName,
      managerName: selPatil.full_name,
      phone: selPatil.mobile_number,
      city: selPatil.city,
      startSerial: 10001,
      endSerial: 10010,
      tagRange: "RT-10001 - RT-10010",
      quantity: 10,
      status: "Dispatched",
      allocatedBy: superAdmin._id,
    });
  }

  // Sample Customer, Vehicle, Emergency Contacts, Subscription, Scan, Alert, Call if empty
  if ((await Customer.countDocuments()) === 0) {
    const cust = await Customer.create({
      full_name: "Amit Verma",
      mobile_number: "+91 98110 99887",
      email: "amit.verma@outlook.com",
      blood_group: "B+",
      city: "Mumbai",
      state: "MH",
    });

    const veh = await Vehicle.create({
      customer_id: cust._id,
      vehicle_number: "MH 02 EE 7701",
      vehicle_type: "Car",
      vehicle_model: "Tata Harrier XZA+",
    });

    await EmergencyContact.create([
      {
        customer_id: cust._id,
        full_name: "Sunita Verma",
        mobile_number: "+91 98200 88771",
        relationship: "Wife",
        is_primary: true,
      },
      {
        customer_id: cust._id,
        full_name: "Ramesh Verma",
        mobile_number: "+91 98201 44332",
        relationship: "Brother",
        is_primary: false,
      },
    ]);

    const tag = await QRTag.findOneAndUpdate(
      { tagCode: "RT-10001" },
      {
        $set: {
          customer_id: cust._id,
          vehicle_id: veh._id,
          status: "activated",
          activatedAt: new Date(),
        },
      },
      { new: true }
    );

    const plan = await PricingPlan.findOne({ code: "PLAN-1YR" });
    await Subscription.create({
      subCode: "SUB-101",
      customer_id: cust._id,
      customerName: cust.full_name,
      phone: cust.mobile_number,
      vehicle_id: veh._id,
      vehicleNo: veh.vehicle_number,
      plan_id: plan?._id,
      planName: plan?.name || "1 Year Smart Protection",
      amount: plan?.price || 299,
      startDate: new Date(),
      expiryDate: new Date(Date.now() + 365 * 86400000),
      autoRenew: true,
      status: "Active",
    });

    const scan = await ScanLog.create({
      scanCode: "SCN-9901",
      tag_id: tag?._id,
      tagCode: "RT-10001",
      vehicle_id: veh._id,
      vehicleNo: veh.vehicle_number,
      vehicleName: veh.vehicle_model,
      customer_id: cust._id,
      reason: "Wrong Parking (Blocking Driveway)",
      location: "Andheri West, Mumbai (19.1363, 72.8276)",
      scannerCity: "Andheri West, Mumbai",
      device: "iPhone 15 • Safari Mobile",
      outcome: "Masked Call Connected (48s)",
      status: "Call Connected",
      responseMinutes: 2.2,
    });

    await AlertLog.create({
      alertCode: "ALT-401",
      scan_id: scan._id,
      tagCode: "RT-10001",
      vehicleNo: veh.vehicle_number,
      customer_id: cust._id,
      alertType: "Wrong Parking",
      channel: "WhatsApp + SMS",
      recipient: `${cust.full_name} (${cust.mobile_number})`,
      deliveryStatus: "Delivered & Read",
      ownerResponse: "Vehicle Moved (Ack)",
    });

    await CallRecord.create({
      callCode: "CALL-5501",
      scan_id: scan._id,
      tagCode: "RT-10001",
      vehicleNo: veh.vehicle_number,
      customer_id: cust._id,
      virtualBridgeNumber: "+91 22 6912 3456",
      durationSeconds: 48,
      callDuration: "48 seconds",
      status: "Connected",
      cost: 0.38,
    });
  }

  if ((await SellerOrder.countDocuments()) === 0) {
    await SellerOrder.create({
      orderCode: "ORD-2026-901",
      seller_id: selPatil._id,
      sellerName: selPatil.organizationName,
      city: selPatil.city,
      packType: "Standard Retail Pack (100 QRs)",
      quantity: 100,
      totalAmount: 9990,
      paymentMode: "Razorpay UPI",
      paymentStatus: "Paid",
      dispatchStatus: "Dispatched via DTDC",
    });
  }

  console.log("Demo data seeded successfully.");
  process.exit(0);
};

seedDemoData().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
