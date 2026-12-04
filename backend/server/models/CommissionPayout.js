import mongoose from "mongoose";

const commissionPayoutSchema = new mongoose.Schema(
  {
    payoutCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    sellerName: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    upiId: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["Settled", "Pending", "Failed"],
      default: "Settled",
    },
    referenceId: {
      type: String,
      trim: true,
      default: "",
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.models.CommissionPayout || mongoose.model("CommissionPayout", commissionPayoutSchema);
