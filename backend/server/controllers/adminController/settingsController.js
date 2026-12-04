import SystemSetting from "../../models/SystemSetting.js";
import NotificationTemplate from "../../models/NotificationTemplate.js";

const DEFAULT_GATEWAYS = {
  smsProvider: "msg91",
  smsAuthKey: "",
  smsSenderId: "RIDETG",
  whatsappToken: "",
  whatsappPhoneId: "",
  paymentProvider: "razorpay",
  razorpayKeyId: "",
  razorpaySecret: "",
};

const DEFAULT_GENERAL = {
  platformName: "RideTag",
  tagline: "Smart Vehicle Protection & Emergency QR Platform",
  supportEmail: "support@ridetag.in",
  helplinePhone: "+91 80000 12345",
  websiteUrl: "https://ridetag.in",
  companyAddress:
    "RideTag Technologies Pvt Ltd, Andheri East, Mumbai, Maharashtra 400069",
  commissionRatePerTag: 30,
};

/**
 * GET /api/admin/settings/gateways
 */
export const getGateways = async (req, res) => {
  try {
    const doc = await SystemSetting.findOne({ key: "gateways" });
    return res.status(200).json({
      success: true,
      data: { ...DEFAULT_GATEWAYS, ...(doc?.data || {}) },
    });
  } catch (error) {
    console.error("getGateways error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load gateway settings",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/settings/gateways
 */
export const updateGateways = async (req, res) => {
  try {
    const existing = await SystemSetting.findOne({ key: "gateways" });
    const merged = { ...DEFAULT_GATEWAYS, ...(existing?.data || {}), ...req.body };

    const updated = await SystemSetting.findOneAndUpdate(
      { key: "gateways" },
      { $set: { key: "gateways", data: merged, updatedBy: req.user._id } },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      message: "Gateway credentials updated successfully!",
      data: updated.data,
    });
  } catch (error) {
    console.error("updateGateways error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save gateway credentials",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/settings/templates
 */
export const getTemplates = async (req, res) => {
  try {
    const templates = await NotificationTemplate.find().sort({ templateCode: 1 });
    return res.status(200).json({
      success: true,
      data: templates.map((t) => ({
        _id: t._id,
        id: t.templateCode,
        title: t.title,
        channel: t.channel,
        dltTemplateId: t.dltTemplateId,
        message: t.message,
        status: t.status,
      })),
    });
  } catch (error) {
    console.error("getTemplates error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load notification templates",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/settings/templates/:id
 */
export const updateTemplate = async (req, res) => {
  try {
    const tpl = await NotificationTemplate.findById(req.params.id);
    if (!tpl) {
      return res.status(404).json({ success: false, message: "Template not found" });
    }
    const { title, channel, dltTemplateId, message, status } = req.body;
    if (title !== undefined) tpl.title = title.trim();
    if (channel !== undefined) tpl.channel = channel.trim();
    if (dltTemplateId !== undefined) tpl.dltTemplateId = dltTemplateId.trim();
    if (message !== undefined) tpl.message = message.trim();
    if (status !== undefined) tpl.status = status;

    await tpl.save();
    return res.status(200).json({
      success: true,
      message: "Notification template updated successfully!",
      data: {
        _id: tpl._id,
        id: tpl.templateCode,
        title: tpl.title,
        channel: tpl.channel,
        dltTemplateId: tpl.dltTemplateId,
        message: tpl.message,
        status: tpl.status,
      },
    });
  } catch (error) {
    console.error("updateTemplate error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update template",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/settings/general
 */
export const getGeneralSettings = async (req, res) => {
  try {
    const doc = await SystemSetting.findOne({ key: "general" });
    return res.status(200).json({
      success: true,
      data: { ...DEFAULT_GENERAL, ...(doc?.data || {}) },
    });
  } catch (error) {
    console.error("getGeneralSettings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load general settings",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/settings/general
 */
export const updateGeneralSettings = async (req, res) => {
  try {
    const existing = await SystemSetting.findOne({ key: "general" });
    const merged = { ...DEFAULT_GENERAL, ...(existing?.data || {}), ...req.body };

    const updated = await SystemSetting.findOneAndUpdate(
      { key: "general" },
      { $set: { key: "general", data: merged, updatedBy: req.user._id } },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      message: "General system settings saved successfully!",
      data: updated.data,
    });
  } catch (error) {
    console.error("updateGeneralSettings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save general settings",
      error: error.message,
    });
  }
};
