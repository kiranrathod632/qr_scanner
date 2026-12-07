import mongoose from "mongoose";

export const CUSTOMER_DOCUMENT_TYPES = [
  "bill",
  "puc",
  "insurance",
  "rc_pvc",
  "driving_license",
  "service_bill",
  "other",
];

const customerDocumentSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: [true, "Customer ID is required"],
      index: true,
    },
    vehicle_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      default: null,
      index: true,
    },
    docType: {
      type: String,
      enum: CUSTOMER_DOCUMENT_TYPES,
      default: "other",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Document title is required"],
      trim: true,
    },
    documentNumber: {
      type: String,
      trim: true,
      default: "",
    },
    providerName: {
      type: String,
      trim: true,
      default: "",
    },
    issueDate: {
      type: Date,
      default: null,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    fileName: {
      type: String,
      trim: true,
      default: "",
    },
    mimeType: {
      type: String,
      trim: true,
      default: "",
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    storagePath: {
      type: String,
      default: "",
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

export default mongoose.models.CustomerDocument ||
  mongoose.model("CustomerDocument", customerDocumentSchema);
