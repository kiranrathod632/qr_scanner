import mongoose from "mongoose";

const emergencyContactSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: [true, "Customer ID is required"],
      index: true,
    },
    full_name: {
      type: String,
      required: [true, "Emergency contact full_name is required"],
      trim: true,
    },
    mobile_number: {
      type: String,
      required: [true, "Emergency contact mobile_number is required"],
      trim: true,
    },
    alternate_mobile_number: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    relationship: {
      type: String,
      trim: true,
      enum: [
        "Father",
        "Mother",
        "Husband",
        "Wife",
        "Son",
        "Daughter",
        "Brother",
        "Sister",
        "Friend",
      ],
    },
    is_primary: {
      type: Boolean,
      default: false,
    },
    is_active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.EmergencyContact || mongoose.model("EmergencyContact", emergencyContactSchema);
