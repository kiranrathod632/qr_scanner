import mongoose from "mongoose";

const sellerOrderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    sellerName: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
      default: "",
    },
    packType: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    tagRange: {
      type: String,
      trim: true,
      default: "",
    },
    allocation_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QRAllocation",
      default: null,
    },
    paymentMode: {
      type: String,
      default: "Razorpay UPI",
      trim: true,
    },
    paymentStatus: {
      type: String,
      enum: ["Paid", "Partial", "Pending", "Failed"],
      default: "Paid",
    },
    paymentHistory: [
      {
        amount: { type: Number, required: true },
        paymentMode: { type: String, default: "Razorpay UPI" },
        referenceId: { type: String, default: "" },
        note: { type: String, default: "" },
        paidAt: { type: Date, default: Date.now },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      },
    ],
    dispatchStatus: {
      type: String,
      default: "Pending Admin Approval",
      trim: true,
    },
    requesterRole: {
      type: String,
      trim: true,
      default: "",
    },
    approvalStatus: {
      type: String,
      enum: ["Pending Approval", "Approved", "Rejected"],
      default: "Pending Approval",
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    rejectedReason: {
      type: String,
      trim: true,
      default: "",
    },
    prefix: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    startSerial: {
      type: Number,
      default: null,
    },
    endSerial: {
      type: Number,
      default: null,
    },
    orderDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.models.SellerOrder || mongoose.model("SellerOrder", sellerOrderSchema);
