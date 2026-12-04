import mongoose from "mongoose";

const pricingPlanSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    badge: {
      type: String,
      trim: true,
      default: "",
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    price: {
      type: Number,
      required: true,
    },
    mrp: {
      type: Number,
      default: 0,
    },
    durationMonths: {
      type: Number,
      default: 12,
    },
    durationLabel: {
      type: String,
      default: "1 Year (365 Days)",
      trim: true,
    },
    qrCount: {
      type: Number,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.PricingPlan || mongoose.model("PricingPlan", pricingPlanSchema);
