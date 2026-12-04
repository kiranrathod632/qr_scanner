import mongoose from "mongoose";

const scanLogSchema = new mongoose.Schema(
  {
    scanCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    tag_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tag",
      default: null,
    },
    tagCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    vehicle_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      default: null,
    },
    vehicleNo: {
      type: String,
      trim: true,
      default: "",
    },
    vehicleName: {
      type: String,
      trim: true,
      default: "",
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
      default: "",
    },
    scannerCity: {
      type: String,
      trim: true,
      default: "",
    },
    device: {
      type: String,
      trim: true,
      default: "",
    },
    outcome: {
      type: String,
      trim: true,
      default: "Alert Sent",
    },
    status: {
      type: String,
      trim: true,
      default: "Owner Notified",
    },
    responseMinutes: {
      type: Number,
      default: 2.4,
    },
    scannedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.models.ScanLog || mongoose.model("ScanLog", scanLogSchema);
