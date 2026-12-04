import mongoose from "mongoose";

const tagSchema = new mongoose.Schema(
  {
    // Serial number: MH-1009, RT-10251
    tagCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    prefix: {
      type: String,
      trim: true,
      uppercase: true,
      default: "RT",
      index: true,
    },

    serialNumber: {
      type: Number,
      index: true,
    },

    // Batch details
    batchName: {
      type: String,
      trim: true,
      default: "",
    },

    batchNumber: {
      type: String,
      trim: true,
      default: "",
    },

    batch_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QRBatch",
      default: null,
    },

    // QR code details
    qrToken: {
      type: String,
      unique: true,
      sparse: true,
    },

    qrUrl: {
      type: String,
      default: "",
    },

    qrImageUrl: {
      type: String,
      default: "",
    },

    qrImageBase64: {
      type: String,
      default: "",
    },

    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedToName: {
      type: String,
      trim: true,
      default: "",
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    activatedAt: {
      type: Date,
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PENDING", "PAID"],
      default: "UNPAID",
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    paymentMode: {
      type: String,
      trim: true,
      default: "",
    },
    soldAt: {
      type: Date,
      default: null,
    },
    soldBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    paymentVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    activatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    vehicle_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      default: null,
    },
    vehicleDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    purchaseInfo: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    documents: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    privacySettings: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    totalScans: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: [
        "available",
        "with_seller",
        "assigned",
        "activated",
        "blocked",
        "UNCLAIMED",
        "ASSIGNED_TO_SELLER",
        "CLAIMED",
        "ACTIVE",
        "INACTIVE",
        "SUSPENDED",
      ],
      default: "available",
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

export default mongoose.models.Tag || mongoose.model("Tag", tagSchema);
