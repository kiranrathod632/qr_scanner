import mongoose from "mongoose";

const callRecordSchema = new mongoose.Schema(
  {
    callCode: {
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
    virtualBridgeNumber: {
      type: String,
      trim: true,
      default: "+91 22 6912 3456",
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    callDuration: {
      type: String,
      trim: true,
      default: "0 seconds",
    },
    status: {
      type: String,
      enum: ["Connected", "Missed", "Failed"],
      default: "Connected",
    },
    cost: {
      type: Number,
      default: 0,
    },
    callTime: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.models.CallRecord || mongoose.model("CallRecord", callRecordSchema);
