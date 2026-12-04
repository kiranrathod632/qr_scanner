import PricingPlan from "../../models/PricingPlan.js";

const formatPlan = (p) => ({
  _id: p._id,
  id: p._id,
  code: p.code,
  name: p.name,
  badge: p.badge,
  isPopular: p.isPopular,
  price: p.price,
  mrp: p.mrp,
  durationMonths: p.durationMonths,
  durationLabel: p.durationLabel,
  qrCount: p.qrCount,
  isActive: p.isActive,
});

/**
 * GET /api/admin/plans
 */
export const getPlans = async (req, res) => {
  try {
    const plans = await PricingPlan.find().sort({ price: 1, createdAt: 1 });
    return res.status(200).json({
      success: true,
      data: plans.map(formatPlan),
    });
  } catch (error) {
    console.error("getPlans error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load pricing plans",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/plans
 */
export const createPlan = async (req, res) => {
  try {
    const {
      name,
      code,
      badge,
      isPopular,
      price,
      mrp,
      durationMonths,
      durationLabel,
      qrCount,
      isActive,
    } = req.body;

    if (!name || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Plan name and price are required",
      });
    }

    const resolvedCode = (code || `PLAN-${Date.now().toString().slice(-4)}`)
      .trim()
      .toUpperCase();

    const exists = await PricingPlan.findOne({ code: resolvedCode });
    if (exists) {
      return res.status(409).json({
        success: false,
        message: "A plan with this code already exists",
      });
    }

    const plan = await PricingPlan.create({
      code: resolvedCode,
      name: name.trim(),
      badge: (badge || "").trim(),
      isPopular: Boolean(isPopular),
      price: Number(price),
      mrp: Number(mrp || price),
      durationMonths: Number(durationMonths ?? 12),
      durationLabel: (durationLabel || "1 Year (365 Days)").trim(),
      qrCount: Number(qrCount || 1),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return res.status(201).json({
      success: true,
      message: "Pricing plan created successfully",
      data: formatPlan(plan),
    });
  } catch (error) {
    console.error("createPlan error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create pricing plan",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/plans/:id
 */
export const updatePlan = async (req, res) => {
  try {
    const { id } = req.params;
    const plan = await PricingPlan.findById(id);
    if (!plan) {
      return res.status(404).json({ success: false, message: "Pricing plan not found" });
    }

    const {
      name,
      code,
      badge,
      isPopular,
      price,
      mrp,
      durationMonths,
      durationLabel,
      qrCount,
      isActive,
    } = req.body;

    if (code) {
      const normalized = code.trim().toUpperCase();
      const dup = await PricingPlan.findOne({ code: normalized, _id: { $ne: id } });
      if (dup) {
        return res.status(409).json({ success: false, message: "Plan code already exists" });
      }
      plan.code = normalized;
    }

    if (name !== undefined) plan.name = name.trim();
    if (badge !== undefined) plan.badge = badge.trim();
    if (isPopular !== undefined) plan.isPopular = Boolean(isPopular);
    if (price !== undefined) plan.price = Number(price);
    if (mrp !== undefined) plan.mrp = Number(mrp);
    if (durationMonths !== undefined) plan.durationMonths = Number(durationMonths);
    if (durationLabel !== undefined) plan.durationLabel = durationLabel.trim();
    if (qrCount !== undefined) plan.qrCount = Number(qrCount);
    if (isActive !== undefined) plan.isActive = Boolean(isActive);

    await plan.save();

    return res.status(200).json({
      success: true,
      message: "Pricing plan updated successfully",
      data: formatPlan(plan),
    });
  } catch (error) {
    console.error("updatePlan error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update pricing plan",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/plans/:id/toggle
 */
export const togglePlanStatus = async (req, res) => {
  try {
    const plan = await PricingPlan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: "Pricing plan not found" });
    }
    plan.isActive = !plan.isActive;
    await plan.save();

    return res.status(200).json({
      success: true,
      message: `Plan ${plan.isActive ? "activated" : "paused"}`,
      data: formatPlan(plan),
    });
  } catch (error) {
    console.error("togglePlanStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to toggle plan status",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/admin/plans/:id
 */
export const deletePlan = async (req, res) => {
  try {
    const plan = await PricingPlan.findByIdAndDelete(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: "Pricing plan not found" });
    }
    return res.status(200).json({
      success: true,
      message: "Pricing plan deleted successfully",
    });
  } catch (error) {
    console.error("deletePlan error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete pricing plan",
      error: error.message,
    });
  }
};
