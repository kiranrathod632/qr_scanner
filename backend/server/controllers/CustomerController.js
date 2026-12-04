import Customer from "../models/Customer.js";
import Vehicle from "../models/Vehicle.js";
import EmergencyContact from "../models/EmergencyContact.js";

/**
 * Helper to build backward-compatible customer object
 */
const formatCustomerResponse = (customerDoc) => {
  const customer = customerDoc.toObject ? customerDoc.toObject({ virtuals: true }) : customerDoc;
  const primaryVehicle = customer.vehicles && customer.vehicles.length > 0 ? customer.vehicles[0] : null;
  const primaryContact = customer.emergency_contacts && customer.emergency_contacts.length > 0 ? customer.emergency_contacts[0] : null;

  return {
    ...customer,
    // Backward compatible fields
    vehicle_number: primaryVehicle ? primaryVehicle.vehicle_number : "",
    vehicle_type: primaryVehicle ? primaryVehicle.vehicle_type : "Car",
    vehicle_model: primaryVehicle ? primaryVehicle.vehicle_model : "",
    vehicle_brand: primaryVehicle ? primaryVehicle.vehicle_brand : "",
    vehicle_color: primaryVehicle ? primaryVehicle.vehicle_color : "",
    qr_code: primaryVehicle ? primaryVehicle.qr_code : undefined,
    emergency_contact_name: primaryContact ? primaryContact.name : "",
    emergency_contact_number: primaryContact ? primaryContact.mobile_number : "",
  };
};

/**
 * Create a new Customer (with optional nested vehicle & emergency contact creation)
 * POST /api/customer/add
 */
export const createCustomer = async (req, res) => {
  try {
    const {
      name,
      mobile_number,
      alternate_mobile_number,
      email,
      blood_group,
      address,
      city,
      state,
      pincode,
      password,
      role_id,
      notes,
      is_active,
      // Optional Vehicle fields
      vehicle_number,
      vehicle_type,
      vehicle_brand,
      vehicle_model,
      vehicle_color,
      qr_code,
      qr_image,
      vehicles,
      // Optional Emergency Contact fields
      emergency_contact_name,
      emergency_contact_number,
      emergency_contact_relationship,
      emergency_contacts,
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Customer name is required",
      });
    }

    if (!mobile_number) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is required",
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

    // 1. Create Customer
    const customer = await Customer.create({
      name: name.trim(),
      mobile_number: mobile_number.trim(),
      alternate_mobile_number: alternate_mobile_number ? alternate_mobile_number.trim() : "",
      email: email ? email.toLowerCase().trim() : "",
      blood_group: blood_group ? blood_group.trim() : "",
      address: address ? address.trim() : "",
      city: city ? city.trim() : "",
      state: state ? state.trim() : "",
      pincode: pincode ? pincode.trim() : "",
      password: password || undefined,
      role_id: role_id || null,
      notes: notes ? notes.trim() : "",
      is_active: is_active !== undefined ? is_active : true,
    });

    // 2. Create Vehicle if provided
    if (vehicle_number) {
      await Vehicle.create({
        customer_id: customer._id,
        vehicle_number: vehicle_number.toUpperCase().trim(),
        vehicle_type: vehicle_type ? vehicle_type.trim() : "Car",
        vehicle_brand: vehicle_brand ? vehicle_brand.trim() : "",
        vehicle_model: vehicle_model ? vehicle_model.trim() : "",
        vehicle_color: vehicle_color ? vehicle_color.trim() : "",
        qr_code: qr_code ? qr_code.trim() : undefined,
        qr_image: qr_image ? qr_image.trim() : "",
      });
    } else if (Array.isArray(vehicles) && vehicles.length > 0) {
      for (const v of vehicles) {
        if (v.vehicle_number) {
          await Vehicle.create({
            customer_id: customer._id,
            vehicle_number: v.vehicle_number.toUpperCase().trim(),
            vehicle_type: v.vehicle_type ? v.vehicle_type.trim() : "Car",
            vehicle_brand: v.vehicle_brand ? v.vehicle_brand.trim() : "",
            vehicle_model: v.vehicle_model ? v.vehicle_model.trim() : "",
            vehicle_color: v.vehicle_color ? v.vehicle_color.trim() : "",
            qr_code: v.qr_code ? v.qr_code.trim() : undefined,
            qr_image: v.qr_image ? v.qr_image.trim() : "",
          });
        }
      }
    }

    // 3. Create Emergency Contact if provided
    if (emergency_contact_number || emergency_contact_name) {
      await EmergencyContact.create({
        customer_id: customer._id,
        name: (emergency_contact_name || "Emergency Contact").trim(),
        mobile_number: (emergency_contact_number || "").trim(),
        relationship: emergency_contact_relationship ? emergency_contact_relationship.trim() : "Family",
        is_primary: true,
      });
    } else if (Array.isArray(emergency_contacts) && emergency_contacts.length > 0) {
      for (let i = 0; i < emergency_contacts.length; i++) {
        const ec = emergency_contacts[i];
        if (ec.mobile_number || ec.name) {
          await EmergencyContact.create({
            customer_id: customer._id,
            name: (ec.name || "Emergency Contact").trim(),
            mobile_number: (ec.mobile_number || "").trim(),
            alternate_mobile_number: ec.alternate_mobile_number ? ec.alternate_mobile_number.trim() : "",
            relationship: ec.relationship ? ec.relationship.trim() : "Family",
            is_primary: ec.is_primary !== undefined ? ec.is_primary : i === 0,
          });
        }
      }
    }

    // Fetch full populated customer
    const fullCustomer = await Customer.findById(customer._id)
      .populate("vehicles")
      .populate("emergency_contacts");

    return res.status(201).json({
      success: true,
      message: "Customer created successfully",
      data: formatCustomerResponse(fullCustomer),
    });
  } catch (error) {
    console.error("createCustomer error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get all customers with search and filters
 * GET /api/customer/list
 */
export const getCustomers = async (req, res) => {
  try {
    const { search, is_active } = req.query;
    let query = {};

    if (is_active !== undefined) {
      query.is_active = is_active === "true" || is_active === true;
    }

    if (search) {
      // Find matching vehicles and contacts first
      const matchingVehicles = await Vehicle.find({
        $or: [
          { vehicle_number: { $regex: search, $options: "i" } },
          { qr_code: { $regex: search, $options: "i" } },
        ],
      }).select("customer_id");

      const matchingContacts = await EmergencyContact.find({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { mobile_number: { $regex: search, $options: "i" } },
        ],
      }).select("customer_id");

      const customerIdsFromVehicles = matchingVehicles.map((v) => v.customer_id);
      const customerIdsFromContacts = matchingContacts.map((c) => c.customer_id);

      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { mobile_number: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { _id: { $in: [...customerIdsFromVehicles, ...customerIdsFromContacts] } },
      ];
    }

    const customers = await Customer.find(query)
      .populate("vehicles")
      .populate("emergency_contacts")
      .sort({ createdAt: -1 });

    const formattedCustomers = customers.map(formatCustomerResponse);

    return res.status(200).json({
      success: true,
      data: formattedCustomers,
    });
  } catch (error) {
    console.error("getCustomers error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get Customer by ID
 * GET /api/customer/:customer_id
 */
export const getCustomerById = async (req, res) => {
  try {
    const customerId = req.params.customer_id || req.params.id;

    const customer = await Customer.findById(customerId)
      .populate("vehicles")
      .populate("emergency_contacts");

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: formatCustomerResponse(customer),
    });
  } catch (error) {
    console.error("getCustomerById error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Get Customer info by QR code (for emergency scanning)
 * GET /api/customer/qr/:qr_code
 */
export const getCustomerByQRCode = async (req, res) => {
  try {
    const { qr_code } = req.params;

    if (!qr_code) {
      return res.status(400).json({
        success: false,
        message: "qr_code parameter is required",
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
        customer: customer
          ? {
              _id: customer._id,
              name: customer.name,
              blood_group: customer.blood_group,
              alternate_mobile_number: customer.alternate_mobile_number,
            }
          : null,
        vehicle: {
          _id: vehicle._id,
          vehicle_number: vehicle.vehicle_number,
          vehicle_type: vehicle.vehicle_type,
          vehicle_brand: vehicle.vehicle_brand,
          vehicle_model: vehicle.vehicle_model,
          vehicle_color: vehicle.vehicle_color,
          qr_code: vehicle.qr_code,
        },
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
    console.error("getCustomerByQRCode error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Update Customer
 * POST /api/customer/update or PUT /api/customer/update/:customer_id
 */
export const updateCustomer = async (req, res) => {
  try {
    const customerId = req.params.customer_id || req.params.id || req.body.customer_id;

    if (!customerId) {
      return res.status(400).json({
        success: false,
        message: "customer_id is required",
      });
    }

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const {
      name,
      mobile_number,
      alternate_mobile_number,
      email,
      blood_group,
      address,
      city,
      state,
      pincode,
      notes,
      is_active,
      // Optional updates for primary vehicle
      vehicle_number,
      vehicle_type,
      vehicle_brand,
      vehicle_model,
      vehicle_color,
      qr_code,
      // Optional updates for primary emergency contact
      emergency_contact_name,
      emergency_contact_number,
      emergency_contact_relationship,
    } = req.body;

    if (name) customer.name = name.trim();
    if (mobile_number) customer.mobile_number = mobile_number.trim();
    if (alternate_mobile_number !== undefined) customer.alternate_mobile_number = alternate_mobile_number.trim();
    if (email !== undefined) customer.email = email.toLowerCase().trim();
    if (blood_group !== undefined) customer.blood_group = blood_group.trim();
    if (address !== undefined) customer.address = address.trim();
    if (city !== undefined) customer.city = city.trim();
    if (state !== undefined) customer.state = state.trim();
    if (pincode !== undefined) customer.pincode = pincode.trim();
    if (notes !== undefined) customer.notes = notes.trim();
    if (is_active !== undefined) customer.is_active = is_active;

    await customer.save();

    // Update or create primary vehicle if vehicle_number or qr_code is provided
    if (vehicle_number || qr_code) {
      let vehicle = await Vehicle.findOne({ customer_id: customerId });
      if (vehicle) {
        if (vehicle_number) vehicle.vehicle_number = vehicle_number.toUpperCase().trim();
        if (vehicle_type) vehicle.vehicle_type = vehicle_type.trim();
        if (vehicle_brand !== undefined) vehicle.vehicle_brand = vehicle_brand.trim();
        if (vehicle_model !== undefined) vehicle.vehicle_model = vehicle_model.trim();
        if (vehicle_color !== undefined) vehicle.vehicle_color = vehicle_color.trim();
        if (qr_code) vehicle.qr_code = qr_code.trim();
        await vehicle.save();
      } else if (vehicle_number) {
        await Vehicle.create({
          customer_id: customerId,
          vehicle_number: vehicle_number.toUpperCase().trim(),
          vehicle_type: vehicle_type ? vehicle_type.trim() : "Car",
          vehicle_brand: vehicle_brand ? vehicle_brand.trim() : "",
          vehicle_model: vehicle_model ? vehicle_model.trim() : "",
          vehicle_color: vehicle_color ? vehicle_color.trim() : "",
          qr_code: qr_code ? qr_code.trim() : undefined,
        });
      }
    }

    // Update or create primary emergency contact
    if (emergency_contact_number || emergency_contact_name) {
      let contact = await EmergencyContact.findOne({ customer_id: customerId });
      if (contact) {
        if (emergency_contact_name) contact.name = emergency_contact_name.trim();
        if (emergency_contact_number) contact.mobile_number = emergency_contact_number.trim();
        if (emergency_contact_relationship) contact.relationship = emergency_contact_relationship.trim();
        await contact.save();
      } else {
        await EmergencyContact.create({
          customer_id: customerId,
          name: (emergency_contact_name || "Emergency Contact").trim(),
          mobile_number: (emergency_contact_number || "").trim(),
          relationship: emergency_contact_relationship ? emergency_contact_relationship.trim() : "Family",
          is_primary: true,
        });
      }
    }

    const updatedCustomer = await Customer.findById(customerId)
      .populate("vehicles")
      .populate("emergency_contacts");

    return res.status(200).json({
      success: true,
      message: "Customer updated successfully",
      data: formatCustomerResponse(updatedCustomer),
    });
  } catch (error) {
    console.error("updateCustomer error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};

/**
 * Delete Customer (and cascade delete associated vehicles & emergency contacts)
 * DELETE /api/customer/delete/:customer_id or DELETE /api/customer/delete
 */
export const deleteCustomer = async (req, res) => {
  try {
    const customerId = req.params.customer_id || req.params.id || req.body.customer_id;

    if (!customerId) {
      return res.status(400).json({
        success: false,
        message: "customer_id is required",
      });
    }

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    // Cascade delete associated vehicles and contacts
    await Vehicle.deleteMany({ customer_id: customerId });
    await EmergencyContact.deleteMany({ customer_id: customerId });
    await Customer.deleteOne({ _id: customerId });

    return res.status(200).json({
      success: true,
      message: "Customer and associated records deleted successfully",
    });
  } catch (error) {
    console.error("deleteCustomer error:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: error.message,
    });
  }
};
