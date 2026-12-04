import mongoose from "mongoose";

const alertLogSchema = new mongoose.Schema(
  {
    alertCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    scan_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ScanLog",
      default: null,
    },
    tagCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    vehicleNo: {
      type: String,
      trim: true,
      default: "",
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    alertType: {
      type: String,
      required: true,
      trim: true,
    },
    channel: {
      type: String,
      default: "WhatsApp + SMS",
      trim: true,
    },
    recipient: {
      type: String,
      trim: true,
      default: "",
    },
    deliveryStatus: {
      type: String,
      default: "Delivered",
      trim: true,
    },
    ownerResponse: {
      type: String,
      default: "Pending",
      trim: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.models.AlertLog || mongoose.model("AlertLog", alertLogSchema);
