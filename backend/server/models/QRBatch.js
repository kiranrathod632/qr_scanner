import mongoose from "mongoose";

const qrBatchSchema = new mongoose.Schema(
  {
    batchCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    prefix: {
      type: String,
      default: "RT",
      trim: true,
      uppercase: true,
    },
    startNum: {
      type: Number,
      required: true,
    },
    endNum: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      default: "Ready in Warehouse",
      trim: true,
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.models.QRBatch || mongoose.model("QRBatch", qrBatchSchema);
