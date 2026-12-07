import EmergencyContact from "../models/EmergencyContact.js";
import Customer from "../models/Customer.js";

const ALLOWED_RELATIONS = [
  "Father",
  "Mother",
  "Husband",
  "Wife",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Friend",
];

/**
 * Add a new Emergency Contact (max 3 per customer)
 * POST /api/emergency-contact/add
 */
export const createEmergencyContact = async (req, res) => {
  try {
    const {
      customer_id,
      full_name,
      name,
      mobile_number,
      alternate_mobile_number,
      relationship,
      is_primary,
      is_active,
    } = req.body;

    const cleanName = String(full_name || name || "").trim();

    if (!customer_id) {
      return res.status(400).json({
        success: false,
        message: "customer_id is required",
      });
    }

    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: "Contact name is required",
      });
    }

    if (!mobile_number) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is required",
      });
    }

    const customer = await Customer.findById(customer_id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const existingCount = await EmergencyContact.countDocuments({ customer_id });
    if (existingCount >= 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 emergency contacts allowed per customer",
      });
    }

    // If this contact is marked primary, demote other contacts for this customer
    if (is_primary) {
      await EmergencyContact.updateMany(
        { customer_id },
        { $set: { is_primary: false } }
      );
    }

    const normalizedRelation = ALLOWED_RELATIONS.includes(relationship)
      ? relationship
      : "Friend";

    const contact = await EmergencyContact.create({
      customer_id,
      full_name: cleanName,
      mobile_number: mobile_number.trim(),
      alternate_mobile_number: alternate_mobile_number ? alternate_mobile_number.trim() : "",
      relationship: normalizedRelation,
      is_primary: is_primary !== undefined ? is_primary : existingCount === 0,
      is_active: is_active !== undefined ? is_active : true,
    });

    return res.status(201).json({
      success: true,
      message: "Emergency contact added successfully",
      data: contact,
    });
  } catch (error) {
    console.error("createEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get all Emergency Contacts with search and filters
 * GET /api/emergency-contact/list
 */
export const getEmergencyContacts = async (req, res) => {
  try {
    const { customer_id, search, is_active } = req.query;
    let query = {};

    if (customer_id) {
      query.customer_id = customer_id;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { mobile_number: { $regex: search, $options: "i" } },
        { relationship: { $regex: search, $options: "i" } },
      ];
    }

    if (is_active !== undefined) {
      query.is_active = is_active === "true" || is_active === true;
    }

    const contacts = await EmergencyContact.find(query)
      .populate("customer_id", "name mobile_number email")
      .sort({ is_primary: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: contacts,
    });
  } catch (error) {
    console.error("getEmergencyContacts error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get Emergency Contact by ID
 * GET /api/emergency-contact/:contact_id
 */
export const getEmergencyContactById = async (req, res) => {
  try {
    const contactId = req.params.contact_id || req.params.id;

    const contact = await EmergencyContact.findById(contactId).populate(
      "customer_id",
      "name mobile_number email"
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Emergency contact not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: contact,
    });
  } catch (error) {
    console.error("getEmergencyContactById error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Update Emergency Contact
 * POST /api/emergency-contact/update or PUT /api/emergency-contact/update/:contact_id
 */
export const updateEmergencyContact = async (req, res) => {
  try {
    const contactId = req.params.contact_id || req.params.id || req.body.contact_id;

    if (!contactId) {
      return res.status(400).json({
        success: false,
        message: "contact_id is required",
      });
    }

    const contact = await EmergencyContact.findById(contactId);
    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Emergency contact not found",
      });
    }

    const {
      name,
      mobile_number,
      alternate_mobile_number,
      relationship,
      is_primary,
      is_active,
    } = req.body;

    if (is_primary && !contact.is_primary) {
      await EmergencyContact.updateMany(
        { customer_id: contact.customer_id, _id: { $ne: contactId } },
        { $set: { is_primary: false } }
      );
    }

    if (name) contact.name = name.trim();
    if (mobile_number) contact.mobile_number = mobile_number.trim();
    if (alternate_mobile_number !== undefined) contact.alternate_mobile_number = alternate_mobile_number.trim();
    if (relationship !== undefined) contact.relationship = relationship.trim();
    if (is_primary !== undefined) contact.is_primary = is_primary;
    if (is_active !== undefined) contact.is_active = is_active;

    await contact.save();

    return res.status(200).json({
      success: true,
      message: "Emergency contact updated successfully",
      data: contact,
    });
  } catch (error) {
    console.error("updateEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Delete Emergency Contact
 * DELETE /api/emergency-contact/delete/:contact_id or DELETE /api/emergency-contact/delete
 */
export const deleteEmergencyContact = async (req, res) => {
  try {
    const contactId = req.params.contact_id || req.params.id || req.body.contact_id;

    if (!contactId) {
      return res.status(400).json({
        success: false,
        message: "contact_id is required",
      });
    }

    const contact = await EmergencyContact.findById(contactId);
    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Emergency contact not found",
      });
    }

    await EmergencyContact.deleteOne({ _id: contactId });

    return res.status(200).json({
      success: true,
      message: "Emergency contact deleted successfully",
    });
  } catch (error) {
    console.error("deleteEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};
