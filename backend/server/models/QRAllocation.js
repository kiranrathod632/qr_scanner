import mongoose from "mongoose";

const qrAllocationSchema = new mongoose.Schema(
  {
    allocationCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    assigneeType: {
      type: String,
      enum: ["seller", "seller_admin"],
      required: true,
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assigneeName: {
      type: String,
      required: true,
      trim: true,
    },
    managerName: {
      type: String,
      trim: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    city: {
      type: String,
      trim: true,
      default: "",
    },
    startSerial: {
      type: Number,
      required: true,
    },
    endSerial: {
      type: Number,
      required: true,
    },
    tagRange: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      default: "Dispatched",
      trim: true,
    },
    order_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SellerOrder",
      default: null,
    },
    totalAmount: {
      type: Number,
      default: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["Paid", "Partial", "Pending"],
      default: "Paid",
    },
    allocatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.models.QRAllocation || mongoose.model("QRAllocation", qrAllocationSchema);
