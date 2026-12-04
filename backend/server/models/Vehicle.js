import mongoose from "mongoose";

const vehicleSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      index: true,
    },
    vehicle_number: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
    },
    vehicle_type: {
      type: String,
      trim: true,
    },
  
    vehicle_model: {
      type: String,
      trim: true,
      default: "", 
    },
 
    is_active: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Vehicle || mongoose.model("Vehicle", vehicleSchema);
