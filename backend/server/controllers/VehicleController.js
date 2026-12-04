import Vehicle from "../models/Vehicle.js";
import Customer from "../models/Customer.js";
import EmergencyContact from "../models/EmergencyContact.js";

/**
 * Add a new Vehicle
 * POST /api/vehicle/add
 */
export const createVehicle = async (req, res) => {
  try {
    const {
      customer_id,
      vehicle_number,
      vehicle_type,
      vehicle_brand,
      vehicle_model,
      vehicle_color,
      qr_code,
      qr_image,
      notes,
      is_active,
    } = req.body;

    if (!customer_id) {
      return res.status(400).json({
        success: false,
        message: "customer_id is required",
      });
    }

    if (!vehicle_number) {
      return res.status(400).json({
        success: false,
        message: "vehicle_number is required",
      });
    }

    // Check if customer exists
    const customer = await Customer.findById(customer_id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    // Check duplicate QR Code if provided
    if (qr_code) {
      const existingQR = await Vehicle.findOne({ qr_code: qr_code.trim() });
      if (existingQR) {
        return res.status(409).json({
          success: false,
          message: "QR Code is already assigned to another vehicle",
        });
      }
    }

    const vehicle = await Vehicle.create({
      customer_id,
      vehicle_number: vehicle_number.toUpperCase().trim(),
      vehicle_type: vehicle_type ? vehicle_type.trim() : "Car",
      vehicle_brand: vehicle_brand ? vehicle_brand.trim() : "",
      vehicle_model: vehicle_model ? vehicle_model.trim() : "",
      vehicle_color: vehicle_color ? vehicle_color.trim() : "",
      qr_code: qr_code ? qr_code.trim() : undefined,
      qr_image: qr_image ? qr_image.trim() : "",
      notes: notes ? notes.trim() : "",
      is_active: is_active !== undefined ? is_active : true,
    });

    const populatedVehicle = await Vehicle.findById(vehicle._id).populate(
      "customer_id",
      "name mobile_number email"
    );

    return res.status(201).json({
      success: true,
      message: "Vehicle added successfully",
      data: populatedVehicle,
    });
  } catch (error) {
    console.error("createVehicle error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get all Vehicles with search and filters
 * GET /api/vehicle/list
 */
export const getVehicles = async (req, res) => {
  try {
    const { search, customer_id, vehicle_type, is_active } = req.query;
    let query = {};

    if (customer_id) {
      query.customer_id = customer_id;
    }

    if (search) {
      query.$or = [
        { vehicle_number: { $regex: search, $options: "i" } },
        { vehicle_brand: { $regex: search, $options: "i" } },
        { vehicle_model: { $regex: search, $options: "i" } },
        { qr_code: { $regex: search, $options: "i" } },
      ];
    }

    if (vehicle_type) {
      query.vehicle_type = vehicle_type;
    }

    if (is_active !== undefined) {
      query.is_active = is_active === "true" || is_active === true;
    }

    const vehicles = await Vehicle.find(query)
      .populate("customer_id", "name mobile_number email blood_group")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: vehicles,
    });
  } catch (error) {
    console.error("getVehicles error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get Vehicle by ID
 * GET /api/vehicle/:vehicle_id
 */
export const getVehicleById = async (req, res) => {
  try {
    const vehicleId = req.params.vehicle_id || req.params.id;

    const vehicle = await Vehicle.findById(vehicleId).populate(
      "customer_id",
      "name mobile_number alternate_mobile_number email blood_group address"
    );

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: vehicle,
    });
  } catch (error) {
    console.error("getVehicleById error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get Vehicle & Customer details by QR Code (Public / Emergency scan)
 * GET /api/vehicle/qr/:qr_code
 */
export const getVehicleByQRCode = async (req, res) => {
  try {
    const { qr_code } = req.params;

    if (!qr_code) {
      return res.status(400).json({
        success: false,
        message: "qr_code is required",
      });
    }

    const vehicle = await Vehicle.findOne({
      qr_code: qr_code.trim(),
      is_active: true,
    }).populate("customer_id");

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "No active vehicle found for this QR code",
      });
    }

    const customer = vehicle.customer_id;
    let emergencyContacts = [];

    if (customer) {
      emergencyContacts = await EmergencyContact.find({
        customer_id: customer._id,
        is_active: true,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        vehicle: {
          _id: vehicle._id,
          vehicle_number: vehicle.vehicle_number,
          vehicle_type: vehicle.vehicle_type,
          vehicle_brand: vehicle.vehicle_brand,
          vehicle_model: vehicle.vehicle_model,
          vehicle_color: vehicle.vehicle_color,
          qr_code: vehicle.qr_code,
        },
        customer: customer
          ? {
              _id: customer._id,
              name: customer.name,
              blood_group: customer.blood_group,
              alternate_mobile_number: customer.alternate_mobile_number,
            }
          : null,
        emergency_contacts: emergencyContacts,
        // Flat legacy fields for backward compatibility
        name: customer ? customer.name : "",
        vehicle_number: vehicle.vehicle_number,
        vehicle_type: vehicle.vehicle_type,
        vehicle_model: vehicle.vehicle_model,
        emergency_contact_name: emergencyContacts[0]?.name || "",
        emergency_contact_number: emergencyContacts[0]?.mobile_number || "",
        blood_group: customer?.blood_group || "",
        alternate_mobile_number: customer?.alternate_mobile_number || "",
      },
    });
  } catch (error) {
    console.error("getVehicleByQRCode error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Update Vehicle
 * POST /api/vehicle/update or PUT /api/vehicle/update/:vehicle_id
 */
export const updateVehicle = async (req, res) => {
  try {
    const vehicleId = req.params.vehicle_id || req.params.id || req.body.vehicle_id;

    if (!vehicleId) {
      return res.status(400).json({
        success: false,
        message: "vehicle_id is required",
      });
    }

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found",
      });
    }

    const {
      customer_id,
      vehicle_number,
      vehicle_type,
      vehicle_brand,
      vehicle_model,
      vehicle_color,
      qr_code,
      qr_image,
      notes,
      is_active,
    } = req.body;

    if (qr_code && qr_code !== vehicle.qr_code) {
      const existingQR = await Vehicle.findOne({
        qr_code: qr_code.trim(),
        _id: { $ne: vehicleId },
      });
      if (existingQR) {
        return res.status(409).json({
          success: false,
          message: "QR code already assigned to another vehicle",
        });
      }
      vehicle.qr_code = qr_code.trim();
    }

    if (customer_id) vehicle.customer_id = customer_id;
    if (vehicle_number) vehicle.vehicle_number = vehicle_number.toUpperCase().trim();
    if (vehicle_type !== undefined) vehicle.vehicle_type = vehicle_type.trim();
    if (vehicle_brand !== undefined) vehicle.vehicle_brand = vehicle_brand.trim();
    if (vehicle_model !== undefined) vehicle.vehicle_model = vehicle_model.trim();
    if (vehicle_color !== undefined) vehicle.vehicle_color = vehicle_color.trim();
    if (qr_image !== undefined) vehicle.qr_image = qr_image.trim();
    if (notes !== undefined) vehicle.notes = notes.trim();
    if (is_active !== undefined) vehicle.is_active = is_active;

    await vehicle.save();

    const updated = await Vehicle.findById(vehicleId).populate(
      "customer_id",
      "name mobile_number email"
    );

    return res.status(200).json({
      success: true,
      message: "Vehicle updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("updateVehicle error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Delete Vehicle
 * DELETE /api/vehicle/delete/:vehicle_id or DELETE /api/vehicle/delete
 */
export const deleteVehicle = async (req, res) => {
  try {
    const vehicleId = req.params.vehicle_id || req.params.id || req.body.vehicle_id;

    if (!vehicleId) {
      return res.status(400).json({
        success: false,
        message: "vehicle_id is required",
      });
    }

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found",
      });
    }

    await Vehicle.deleteOne({ _id: vehicleId });

    return res.status(200).json({
      success: true,
      message: "Vehicle deleted successfully",
    });
  } catch (error) {
    console.error("deleteVehicle error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};
