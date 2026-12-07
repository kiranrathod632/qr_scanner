import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  QrCode,
  Sun,
  Moon,
  LogOut,
  Menu,
  Car,
  Phone,
  PhoneCall,
  FileText,
  User,
  ShieldCheck,
  Plus,
  Trash2,
  Edit3,
  Download,
  Eye,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ScanLine,
  Bell,
  BellRing,
  Camera,
  X,
  Star,
  ExternalLink,
  Receipt,
  Shield,
  FileCheck2,
  CreditCard,
  Wrench,
  FolderOpen,
  Home,
  Lock,
} from "lucide-react";
import { customerApi } from "../../services/customerApi";
import { useCustomerAuth } from "../../context/CustomerAuthContext";

const EMERGENCY_RELATIONS = [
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

const BLOOD_GROUPS = ["", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

const DOC_TYPES = [
  {
    key: "bill",
    label: "Vehicle / Bike Bill",
    short: "Bill / Invoice",
    icon: Receipt,
    badgeClass:
      "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
  },
  {
    key: "puc",
    label: "PUC Certificate (Pollution)",
    short: "PUC",
    icon: FileCheck2,
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
  {
    key: "insurance",
    label: "Vehicle Insurance",
    short: "Insurance",
    icon: Shield,
    badgeClass:
      "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  },
  {
    key: "rc_pvc",
    label: "RC / PVC Smart Card",
    short: "RC / PVC",
    icon: CreditCard,
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
  {
    key: "driving_license",
    label: "Driving License",
    short: "License",
    icon: User,
    badgeClass:
      "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800",
  },
  {
    key: "service_bill",
    label: "Service / Repair Bill",
    short: "Service",
    icon: Wrench,
    badgeClass:
      "bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800",
  },
  {
    key: "other",
    label: "Other Document",
    short: "Other",
    icon: FolderOpen,
    badgeClass:
      "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  },
];

const DOC_TYPE_MAP = Object.fromEntries(DOC_TYPES.map((t) => [t.key, t]));

const formatBytes = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const extractScanCodeFromInput = (raw = "") => {
  const input = String(raw || "").trim();
  if (!input) return "";
  const match = input.match(/\/scan\/([^/?#]+)/i);
  return (match ? decodeURIComponent(match[1]) : input).trim();
};

export default function CustomerDashboardView({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const { customer: authCustomer, setCustomer, logoutCustomer } = useCustomerAuth();

  const [activeSection, setActiveSection] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Profile form
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    alternate_mobile_number: "",
    email: "",
    blood_group: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    current_password: "",
    new_password: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Vehicle modal
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vehicleForm, setVehicleForm] = useState({
    vehicle_number: "",
    vehicle_type: "Car",
    vehicle_model: "",
    notes: "",
    tagCode: "",
  });
  const [vehicleBusy, setVehicleBusy] = useState(false);
  const [modalVerifiedQr, setModalVerifiedQr] = useState(null);
  const [modalVerifyingQr, setModalVerifyingQr] = useState(false);
  const [modalQrError, setModalQrError] = useState("");
  const [modalCameraActive, setModalCameraActive] = useState(false);
  const [modalCameraNote, setModalCameraNote] = useState("");
  const modalVideoRef = useRef(null);
  const modalStreamRef = useRef(null);
  const modalRafRef = useRef(null);

  // Emergency Contact modal
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [contactForm, setContactForm] = useState({
    full_name: "",
    mobile_number: "",
    alternate_mobile_number: "",
    address: "",
    relationship: "Friend",
    is_primary: false,
  });
  const [contactBusy, setContactBusy] = useState(false);

  // Documents filter + modal
  const [docTypeFilter, setDocTypeFilter] = useState("all");
  const [docVehicleFilter, setDocVehicleFilter] = useState("all");
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [docForm, setDocForm] = useState({
    docType: "insurance",
    title: "",
    vehicle_id: "",
    documentNumber: "",
    providerName: "",
    issueDate: "",
    expiryDate: "",
    notes: "",
    fileName: "",
    mimeType: "",
    fileData: "",
    removeFile: false,
  });
  const [docBusy, setDocBusy] = useState(false);

  // Document preview modal
  const [previewState, setPreviewState] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // QR Scanner & Alerts section state
  const [alertsTab, setAlertsTab] = useState("notifications"); // 'notifications' | 'scans' | 'calls'
  const [scannerInput, setScannerInput] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const [ackBusyId, setAckBusyId] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const stopModalCamera = useCallback(() => {
    if (modalRafRef.current) {
      cancelAnimationFrame(modalRafRef.current);
      modalRafRef.current = null;
    }
    if (modalStreamRef.current) {
      modalStreamRef.current.getTracks().forEach((t) => t.stop());
      modalStreamRef.current = null;
    }
    setModalCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      stopModalCamera();
    };
  }, [stopCamera, stopModalCamera]);

  useEffect(() => {
    if (!vehicleModalOpen) {
      stopModalCamera();
    }
  }, [vehicleModalOpen, stopModalCamera]);

  useEffect(() => {
    if (activeSection !== "alerts") {
      stopCamera();
    }
  }, [activeSection, stopCamera]);

  const flashSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const res = await customerApi.dashboard.get();
      const data = res.data;
      setDashboard(data);
      if (data?.customer) {
        setCustomer(data.customer);
        setProfileForm({
          full_name: data.customer.full_name || "",
          alternate_mobile_number: data.customer.alternate_mobile_number || "",
          email: data.customer.email || "",
          blood_group: data.customer.blood_group || "",
          address: data.customer.address || "",
          city: data.customer.city || "",
          state: data.customer.state || "",
          pincode: data.customer.pincode || "",
          current_password: "",
          new_password: "",
        });
      }
    } catch (err) {
      setError(err.message || "Failed to load customer dashboard");
    } finally {
      setLoading(false);
    }
  }, [setCustomer]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    return () => {
      if (previewState?.blobUrl) {
        window.URL.revokeObjectURL(previewState.blobUrl);
      }
    };
  }, [previewState]);

  const vehicles = dashboard?.vehicles || [];
  const emergencyContacts = dashboard?.emergencyContacts || [];
  const documents = dashboard?.documents || [];
  const recentScans = dashboard?.recentScans || [];
  const alertLogs = dashboard?.alertLogs || [];
  const callRecords = dashboard?.callRecords || [];
  const summary = dashboard?.summary || {
    vehiclesCount: 0,
    activeQrCount: 0,
    totalQrCount: 0,
    emergencyContactsCount: 0,
    documentsCount: 0,
    expiredDocsCount: 0,
    expiringSoonDocsCount: 0,
    totalScans: 0,
    totalAlerts: 0,
    unreadAlertsCount: 0,
    totalCalls: 0,
  };

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (docTypeFilter !== "all" && d.docType !== docTypeFilter) return false;
      if (docVehicleFilter !== "all" && String(d.vehicle_id || "") !== docVehicleFilter) {
        return false;
      }
      return true;
    });
  }, [documents, docTypeFilter, docVehicleFilter]);

  const docAlertsCount =
    Number(summary.expiredDocsCount || 0) + Number(summary.expiringSoonDocsCount || 0);
  const totalNotificationsBadge =
    Number(summary.unreadAlertsCount || 0) + docAlertsCount;

  const handleNavSelect = (key) => {
    setActiveSection(key);
    setMobileMenuOpen(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError("");
    setSavingProfile(true);
    try {
      const payload = {
        full_name: profileForm.full_name,
        alternate_mobile_number: profileForm.alternate_mobile_number,
        email: profileForm.email,
        blood_group: profileForm.blood_group,
        address: profileForm.address,
        city: profileForm.city,
        state: profileForm.state,
        pincode: profileForm.pincode,
      };
      if (profileForm.new_password) {
        payload.current_password = profileForm.current_password;
        payload.new_password = profileForm.new_password;
      }
      const res = await customerApi.dashboard.updateProfile(payload);
      setCustomer(res.data);
      setProfileForm((p) => ({ ...p, current_password: "", new_password: "" }));
      flashSuccess(res.message || "Profile updated successfully");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  // Vehicle handlers
  const verifyVehicleModalQr = useCallback(
    async (rawCode) => {
      const code = extractScanCodeFromInput(rawCode);
      if (!code) {
        setModalQrError("Please scan or enter a QR sticker code (e.g. RT-10001)");
        return null;
      }
      setModalVerifyingQr(true);
      setModalQrError("");
      try {
        const res = await customerApi.verifyQr(code);
        if (res?.data) {
          setModalVerifiedQr(res.data);
          setVehicleForm((prev) => ({ ...prev, tagCode: res.data.tagCode }));
          stopModalCamera();
          return res.data;
        }
      } catch (err) {
        setModalVerifiedQr(null);
        setModalQrError(err.message || "Unable to verify QR sticker");
      } finally {
        setModalVerifyingQr(false);
      }
      return null;
    },
    [stopModalCamera]
  );

  const startModalCamera = async () => {
    setModalQrError("");
    setModalCameraNote("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setModalCameraNote("Camera is unavailable on this browser. Enter QR code manually.");
      return;
    }
    if (!("BarcodeDetector" in window)) {
      setModalCameraNote(
        "Live camera QR decoding is not supported on this browser. Type/paste QR code manually."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      modalStreamRef.current = stream;
      setModalCameraActive(true);

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      setTimeout(() => {
        if (modalVideoRef.current) {
          modalVideoRef.current.srcObject = stream;
          modalVideoRef.current.play().catch(() => {});
        }
      }, 50);

      const scanFrame = async () => {
        if (!modalStreamRef.current) return;
        const video = modalVideoRef.current;
        if (video && video.readyState >= 2) {
          try {
            const barcodes = await detector.detect(video);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              const extracted = extractScanCodeFromInput(barcodes[0].rawValue);
              if (extracted) {
                setVehicleForm((prev) => ({ ...prev, tagCode: extracted }));
                await verifyVehicleModalQr(extracted);
                return;
              }
            }
          } catch {
            // Continue scanning
          }
        }
        modalRafRef.current = requestAnimationFrame(scanFrame);
      };

      modalRafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopModalCamera();
      setModalCameraNote(err.message || "Unable to access camera.");
    }
  };

  const openAddVehicleModal = () => {
    setEditingVehicle(null);
    setModalVerifiedQr(null);
    setModalQrError("");
    setModalCameraNote("");
    setVehicleForm({
      vehicle_number: "",
      vehicle_type: "Car",
      vehicle_model: "",
      notes: "",
      tagCode: "",
    });
    setVehicleModalOpen(true);
  };

  const openEditVehicleModal = (v) => {
    setEditingVehicle(v);
    setModalVerifiedQr(null);
    setModalQrError("");
    setModalCameraNote("");
    setVehicleForm({
      vehicle_number: v.vehicle_number || "",
      vehicle_type: v.vehicle_type || "Car",
      vehicle_model: v.vehicle_model || "",
      notes: v.notes || "",
      tagCode: "",
    });
    setVehicleModalOpen(true);
  };

  const handleVehicleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setModalQrError("");

    let tagCodeToSend = "";
    if (!editingVehicle?.tagCode) {
      tagCodeToSend = modalVerifiedQr?.tagCode || "";
      if (!tagCodeToSend && vehicleForm.tagCode.trim()) {
        const verified = await verifyVehicleModalQr(vehicleForm.tagCode);
        if (!verified) return;
        tagCodeToSend = verified.tagCode;
      }
    }

    setVehicleBusy(true);
    try {
      const payload = {
        vehicle_number: vehicleForm.vehicle_number,
        vehicle_type: vehicleForm.vehicle_type,
        vehicle_model: vehicleForm.vehicle_model,
        notes: vehicleForm.notes,
        ...(tagCodeToSend ? { tagCode: tagCodeToSend } : {}),
      };

      if (editingVehicle) {
        await customerApi.vehicles.update(editingVehicle._id, payload);
        flashSuccess("Vehicle updated successfully");
      } else {
        await customerApi.vehicles.add(payload);
        flashSuccess("Vehicle added successfully");
      }
      stopModalCamera();
      setVehicleModalOpen(false);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to save vehicle");
    } finally {
      setVehicleBusy(false);
    }
  };

  const handleDeleteVehicle = async (vehicleId) => {
    if (!window.confirm("Remove this vehicle from your profile?")) return;
    setError("");
    try {
      await customerApi.vehicles.remove(vehicleId);
      flashSuccess("Vehicle removed");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to delete vehicle");
    }
  };

  // Emergency Contact handlers
  const openAddContactModal = () => {
    setEditingContact(null);
    setContactForm({
      full_name: "",
      mobile_number: "",
      alternate_mobile_number: "",
      address: "",
      relationship: "Friend",
      is_primary: emergencyContacts.length === 0,
    });
    setContactModalOpen(true);
  };

  const openEditContactModal = (ec) => {
    setEditingContact(ec);
    setContactForm({
      full_name: ec.full_name || "",
      mobile_number: ec.mobile_number || "",
      alternate_mobile_number: ec.alternate_mobile_number || "",
      address: ec.address || "",
      relationship: ec.relationship || "Friend",
      is_primary: Boolean(ec.is_primary),
    });
    setContactModalOpen(true);
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setContactBusy(true);
    try {
      if (editingContact) {
        await customerApi.emergencyContacts.update(editingContact._id, contactForm);
        flashSuccess("Emergency contact updated");
      } else {
        await customerApi.emergencyContacts.add(contactForm);
        flashSuccess("Emergency contact added");
      }
      setContactModalOpen(false);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to save emergency contact");
    } finally {
      setContactBusy(false);
    }
  };

  const handleDeleteContact = async (contactId) => {
    if (!window.confirm("Delete this emergency contact?")) return;
    setError("");
    try {
      await customerApi.emergencyContacts.remove(contactId);
      flashSuccess("Emergency contact removed");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to delete emergency contact");
    }
  };

  // Document handlers
  const openAddDocModal = (defaultType = "insurance") => {
    setEditingDoc(null);
    setDocForm({
      docType: defaultType,
      title: "",
      vehicle_id: vehicles[0]?._id || "",
      documentNumber: "",
      providerName: "",
      issueDate: "",
      expiryDate: "",
      notes: "",
      fileName: "",
      mimeType: "",
      fileData: "",
      removeFile: false,
    });
    setDocModalOpen(true);
  };

  const openEditDocModal = (doc) => {
    setEditingDoc(doc);
    setDocForm({
      docType: doc.docType || "other",
      title: doc.title || "",
      vehicle_id: doc.vehicle_id || "",
      documentNumber: doc.documentNumber || "",
      providerName: doc.providerName || "",
      issueDate: doc.issueDate && doc.issueDate !== "—" ? doc.issueDate : "",
      expiryDate: doc.expiryDate && doc.expiryDate !== "—" ? doc.expiryDate : "",
      notes: doc.notes || "",
      fileName: doc.fileName || "",
      mimeType: doc.mimeType || "",
      fileData: "",
      removeFile: false,
    });
    setDocModalOpen(true);
  };

  const handleDocFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!allowed.includes(file.type)) {
      setError("Unsupported file format. Please upload PDF, JPG, PNG, or WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File size must be under 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setDocForm((prev) => ({
        ...prev,
        fileName: file.name,
        mimeType: file.type,
        fileData: String(reader.result || ""),
        removeFile: false,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleDocSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setDocBusy(true);
    try {
      const payload = {
        docType: docForm.docType,
        title: docForm.title,
        vehicle_id: docForm.vehicle_id || null,
        documentNumber: docForm.documentNumber,
        providerName: docForm.providerName,
        issueDate: docForm.issueDate || null,
        expiryDate: docForm.expiryDate || null,
        notes: docForm.notes,
        ...(docForm.fileData
          ? {
              fileName: docForm.fileName,
              mimeType: docForm.mimeType,
              fileData: docForm.fileData,
            }
          : {}),
        ...(docForm.removeFile ? { removeFile: true } : {}),
      };

      if (editingDoc) {
        await customerApi.documents.update(editingDoc._id, payload);
        flashSuccess("Document updated successfully");
      } else {
        await customerApi.documents.add(payload);
        flashSuccess("Document added to your vault");
      }
      setDocModalOpen(false);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to save document");
    } finally {
      setDocBusy(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm("Delete this document permanently?")) return;
    setError("");
    try {
      await customerApi.documents.remove(docId);
      flashSuccess("Document deleted");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to delete document");
    }
  };

  const handlePreviewDoc = async (doc) => {
    if (!doc.hasFile) return;
    setError("");
    setPreviewLoading(true);
    try {
      const { blobUrl, mimeType } = await customerApi.documents.fetchFileBlobUrl(doc._id);
      setPreviewState({ doc, blobUrl, mimeType: mimeType || doc.mimeType });
    } catch (err) {
      setError(err.message || "Unable to open document file");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadDoc = async (doc) => {
    if (!doc.hasFile) return;
    setError("");
    try {
      const { blobUrl } = await customerApi.documents.fetchFileBlobUrl(doc._id);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = doc.fileName || `${doc.title || "document"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      setError(err.message || "Unable to download document");
    }
  };

  const closePreview = () => {
    if (previewState?.blobUrl) {
      window.URL.revokeObjectURL(previewState.blobUrl);
    }
    setPreviewState(null);
  };

  // QR Scanner & Alert handlers
  const startScannerCamera = async () => {
    setCameraNote("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraNote("Camera is unavailable on this browser. Enter QR tag code manually below.");
      return;
    }
    if (!("BarcodeDetector" in window)) {
      setCameraNote(
        "Live camera QR decoding is not supported in this browser. Enter the QR tag code (e.g. RT-10001) below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      const scanFrame = async () => {
        if (!streamRef.current) return;
        const video = videoRef.current;
        if (video && video.readyState >= 2) {
          try {
            const barcodes = await detector.detect(video);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              const extracted = extractScanCodeFromInput(barcodes[0].rawValue);
              if (extracted) {
                stopCamera();
                navigate(`/scan/${encodeURIComponent(extracted)}`);
                return;
              }
            }
          } catch {
            // Continue scanning
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopCamera();
      setCameraNote(err.message || "Unable to access camera. Enter QR code manually.");
    }
  };

  const handleOpenScannedQr = (e) => {
    e.preventDefault();
    const extracted = extractScanCodeFromInput(scannerInput);
    if (!extracted) return;
    navigate(`/scan/${encodeURIComponent(extracted)}`);
  };

  const handleAcknowledgeAlert = async (alertId) => {
    setAckBusyId(alertId);
    setError("");
    try {
      await customerApi.alerts.acknowledge(alertId);
      flashSuccess("Alert notification marked as acknowledged");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to acknowledge alert");
    } finally {
      setAckBusyId("");
    }
  };

  const displayCustomer = dashboard?.customer || authCustomer || {};
  const initials =
    (displayCustomer.full_name || "CU")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "CU";

  // Ordered per user request: Dashboard -> Emergency Contacts -> Documents -> QR Scanner & Alerts -> Vehicles -> My Details
  const sidebarItems = [
    {
      key: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      key: "emergency",
      label: "Emergency Contacts",
      icon: Phone,
      badge: `${summary.emergencyContactsCount}/3`,
    },
    {
      key: "documents",
      label: "Documents",
      icon: FileText,
      badge: docAlertsCount > 0 ? `${docAlertsCount}!` : String(summary.documentsCount),
      badgeTone: docAlertsCount > 0 ? "warn" : "default",
    },
    {
      key: "alerts",
      label: "QR Scanner & Alerts",
      icon: BellRing,
      badge: summary.unreadAlertsCount > 0 ? String(summary.unreadAlertsCount) : null,
      badgeTone: summary.unreadAlertsCount > 0 ? "danger" : "default",
    },
    {
      key: "vehicles",
      label: "My Vehicles & QR",
      icon: Car,
      badge: String(summary.vehiclesCount),
    },
    {
      key: "profile",
      label: "My Details",
      icon: User,
      badge: null,
    },
  ];

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full justify-between p-3 bg-transparent text-slate-800 dark:text-slate-200">
      <div className="space-y-1.5">
        <div className="px-3 pb-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider font-grotesk">
          Customer Menu
        </div>

        {sidebarItems.map((item) => {
          const active = activeSection === item.key;
          const IconComp = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavSelect(item.key)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl font-grotesk text-sm transition-all text-left ${
                active
                  ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 font-bold border-l-4 border-l-blue-600 border border-blue-200/70 dark:border-blue-800/50 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161c2b] font-semibold border border-transparent"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <IconComp
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-blue-600 dark:text-blue-400" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                    item.badgeTone === "danger"
                      ? "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300"
                      : item.badgeTone === "warn"
                      ? "bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300"
                      : "bg-slate-100 dark:bg-[#1a2033] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Quick Actions inside Sidebar */}
        <div className="pt-4 mt-3 border-t border-slate-200 dark:border-[#1e2436] space-y-2">
          <div className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider font-grotesk">
            Quick Add
          </div>
          <button
            type="button"
            onClick={() => {
              handleNavSelect("emergency");
              if (emergencyContacts.length < 3) openAddContactModal();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold font-grotesk text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 hover:bg-emerald-100/70 transition"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Emergency Contact</span>
          </button>
          <button
            type="button"
            onClick={() => {
              handleNavSelect("documents");
              openAddDocModal("insurance");
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold font-grotesk text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 hover:bg-blue-100/70 transition"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>Add Bill / PUC / Insurance</span>
          </button>
        </div>
      </div>

      {/* Sidebar Footer Info */}
      <div className="pt-4 mt-4 border-t border-slate-200 dark:border-[#1e2436] space-y-2.5">
        <div className="p-3 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-950/30 text-xs text-slate-600 dark:text-slate-400 space-y-1">
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 font-grotesk">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>{displayCustomer.id || "Customer Account"}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {summary.activeQrCount} Active QR • {summary.documentsCount} Saved Docs
          </p>
        </div>
        <Link
          to="/"
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] text-xs font-bold font-grotesk text-slate-600 dark:text-slate-300 hover:border-blue-500 transition"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Back to Website</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c0f17] text-slate-800 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0c0f17]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#1e2436] shadow-xs transition-colors">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 flex items-center justify-between h-[64px] gap-2 sm:gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161b28] rounded-xl lg:hidden transition"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link to="/" className="flex items-center gap-2.5 select-none">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-grotesk font-black flex items-center justify-center text-sm shadow-sm shadow-blue-500/20">
                <QrCode className="w-4 h-4" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-grotesk font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                  Ride<b className="text-blue-600 font-extrabold">Tag</b>
                </span>
                <span className="hidden sm:inline-block text-[10px] font-grotesk font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                  Customer Portal
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => handleNavSelect("alerts")}
              title="QR Scanner & Alert Notifications"
              className="relative w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-blue-500 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {totalNotificationsBadge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {totalNotificationsBadge}
                </span>
              )}
            </button>

            <button
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-blue-500 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <div className="flex items-center gap-2.5 pl-1 border-l border-slate-200 dark:border-[#1e2436]">
              <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 font-grotesk font-bold flex items-center justify-center text-xs">
                {initials}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-bold font-grotesk text-slate-900 dark:text-white leading-tight">
                  {displayCustomer.full_name || "Vehicle Owner"}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {displayCustomer.mobile_number || displayCustomer.id}
                </div>
              </div>
              <button
                onClick={logoutCustomer}
                title="Sign Out"
                aria-label="Sign Out"
                className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-rose-400 hover:text-rose-600 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* App Shell: 1440px Centered Container with Left Sidebar */}
      <div className="w-full max-w-[1440px] mx-auto flex-1 flex flex-col lg:grid lg:grid-cols-[260px_1fr] lg:items-start min-h-[calc(100vh-64px)]">
        {/* Desktop Sidebar */}
        <nav
          aria-label="Customer Sidebar Navigation"
          className="hidden lg:flex lg:flex-col p-2.5 border-r border-slate-200 dark:border-[#1e2436] bg-transparent lg:sticky lg:top-[64px] lg:h-[calc(100vh-64px)] lg:overflow-y-auto w-[260px] shrink-0"
        >
          {renderSidebarNav()}
        </nav>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-[280px] max-w-[85vw] bg-white dark:bg-[#121622] border-r border-slate-200 dark:border-[#1e2436] shadow-2xl flex flex-col z-10">
              <div className="h-[64px] px-4 flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436]">
                <span className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                  Customer Menu
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderSidebarNav()}</div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="p-4 sm:p-6 lg:p-8 min-w-0 flex-1 w-full space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button onClick={() => setError("")}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold font-grotesk flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
              <button onClick={() => setSuccessMsg("")}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="admin-card p-10 text-center text-xs font-grotesk font-bold text-slate-400">
              Loading your Customer Dashboard...
            </div>
          ) : (
            <>
              {/* SECTION 1: DASHBOARD OVERVIEW */}
              {activeSection === "dashboard" && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
                    <div>
                      <div className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
                        Customer Dashboard • {displayCustomer.id || "Profile"}
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                        Welcome back, {displayCustomer.full_name || "Vehicle Owner"}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Quick overview of your emergency contacts, Bill/PUC/Insurance vault, QR stickers, and scan alert notifications.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setActiveSection("documents");
                          openAddDocModal("insurance");
                        }}
                        className="admin-btn-primary text-xs py-2 px-3.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Document</span>
                      </button>
                      <button
                        onClick={() => setActiveSection("alerts")}
                        className="admin-btn-secondary text-xs py-2 px-3.5"
                      >
                        <QrCode className="w-3.5 h-3.5 text-blue-600" />
                        <span>QR Scanner &amp; Alerts</span>
                      </button>
                    </div>
                  </div>

                  {/* KPI Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <button
                      type="button"
                      onClick={() => setActiveSection("emergency")}
                      className="admin-card p-4 text-left hover:border-emerald-400 transition space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-400 font-grotesk uppercase">
                        <span>Emergency Contacts</span>
                        <Phone className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white">
                        {summary.emergencyContactsCount} / 3
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Click to add or manage SOS contacts
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection("documents")}
                      className="admin-card p-4 text-left hover:border-indigo-400 transition space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-400 font-grotesk uppercase">
                        <span>Documents Vault</span>
                        <FileText className="w-4 h-4 text-indigo-600" />
                      </div>
                      <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white">
                        {summary.documentsCount}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {summary.expiredDocsCount > 0 ? (
                          <span className="text-rose-600 font-bold">
                            {summary.expiredDocsCount} Expired
                          </span>
                        ) : summary.expiringSoonDocsCount > 0 ? (
                          <span className="text-amber-600 font-bold">
                            {summary.expiringSoonDocsCount} Expiring soon
                          </span>
                        ) : (
                          "Bill, PUC, Insurance & RC/PVC"
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection("alerts")}
                      className="admin-card p-4 text-left hover:border-rose-400 transition space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-400 font-grotesk uppercase">
                        <span>QR Alert Notifications</span>
                        <BellRing className="w-4 h-4 text-rose-600" />
                      </div>
                      <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white">
                        {summary.totalAlerts}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {summary.unreadAlertsCount > 0 ? (
                          <span className="text-rose-600 font-bold">
                            {summary.unreadAlertsCount} pending acknowledgment
                          </span>
                        ) : (
                          `${summary.totalScans} total QR scans logged`
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection("vehicles")}
                      className="admin-card p-4 text-left hover:border-blue-400 transition space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-400 font-grotesk uppercase">
                        <span>Vehicles &amp; QR Tags</span>
                        <Car className="w-4 h-4 text-blue-600" />
                      </div>
                      <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white">
                        {summary.vehiclesCount}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {summary.activeQrCount} Active QR / {summary.totalQrCount} Linked
                      </div>
                    </button>
                  </div>

                  {/* Document Expiry Banner if any */}
                  {docAlertsCount > 0 && (
                    <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold font-grotesk">
                            Document Renewal Reminder
                          </div>
                          <div>
                            You have {summary.expiredDocsCount} expired and{" "}
                            {summary.expiringSoonDocsCount} expiring-soon document(s) (PUC / Insurance).
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => setActiveSection("documents")}
                        className="admin-btn-secondary text-xs py-1.5 px-3 shrink-0"
                      >
                        Review Documents
                      </button>
                    </div>
                  )}

                  {/* Two-Column Overview Widgets */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left: Recent QR Alert Notifications */}
                    <div className="lg:col-span-7 admin-card p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white flex items-center gap-2">
                          <BellRing className="w-4 h-4 text-rose-600" />
                          <span>Latest QR Alert Notifications</span>
                        </h2>
                        <button
                          onClick={() => setActiveSection("alerts")}
                          className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Open Alerts &amp; Scanner
                        </button>
                      </div>

                      {alertLogs.length === 0 && recentScans.length === 0 ? (
                        <div className="p-6 rounded-xl bg-slate-50 dark:bg-[#151926] border border-dashed border-slate-200 dark:border-[#22293e] text-center space-y-2">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            No QR scan alerts yet. When anyone scans your sticker for No Parking, Door Open, or Emergency, notifications appear here immediately.
                          </p>
                          <button
                            onClick={() => setActiveSection("alerts")}
                            className="admin-btn-secondary text-xs py-1.5 px-3"
                          >
                            Open QR Scanner &amp; Alerts
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {(alertLogs.length > 0 ? alertLogs.slice(0, 5) : recentScans.slice(0, 5)).map(
                            (item) => (
                              <div
                                key={item._id}
                                className="p-3 rounded-xl bg-slate-50 dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                    <span className="font-mono text-blue-600 dark:text-blue-400">
                                      {item.tagCode}
                                    </span>
                                    <span>•</span>
                                    <span>{item.alertType || item.reason}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.vehicleNo || "Vehicle"} •{" "}
                                    {item.channel || item.location} •{" "}
                                    {item.sentAt || item.scannedAt}
                                  </div>
                                </div>
                                {item.alertCode && !item.isAcknowledged ? (
                                  <button
                                    onClick={() => handleAcknowledgeAlert(item._id)}
                                    disabled={ackBusyId === item._id}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold font-grotesk shrink-0"
                                  >
                                    {ackBusyId === item._id ? "Saving..." : "Acknowledge"}
                                  </button>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start sm:self-center">
                                    {item.ownerResponse || item.status}
                                  </span>
                                )}
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right: Emergency Contacts + Recent Documents */}
                    <div className="lg:col-span-5 space-y-5">
                      <div className="admin-card p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white flex items-center gap-2">
                            <Phone className="w-4 h-4 text-emerald-600" />
                            <span>Emergency Contacts ({emergencyContacts.length}/3)</span>
                          </h2>
                          <button
                            onClick={() => setActiveSection("emergency")}
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Manage
                          </button>
                        </div>

                        {emergencyContacts.length === 0 ? (
                          <button
                            onClick={() => {
                              setActiveSection("emergency");
                              openAddContactModal();
                            }}
                            className="w-full p-4 rounded-xl border border-dashed border-slate-200 dark:border-[#22293e] text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-[#151926]"
                          >
                            + Add Your First Emergency Contact
                          </button>
                        ) : (
                          <div className="space-y-2">
                            {emergencyContacts.map((ec) => (
                              <div
                                key={ec._id}
                                className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] flex items-center justify-between text-xs"
                              >
                                <div>
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {ec.full_name}{" "}
                                    {ec.is_primary && (
                                      <span className="text-[10px] text-blue-600">(Primary)</span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {ec.relationship}
                                  </div>
                                </div>
                                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                                  {ec.mobile_number}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="admin-card p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white flex items-center gap-2">
                            <FileText className="w-4 h-4 text-indigo-600" />
                            <span>Saved Documents</span>
                          </h2>
                          <button
                            onClick={() => setActiveSection("documents")}
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            View All
                          </button>
                        </div>
                        {documents.length === 0 ? (
                          <button
                            onClick={() => {
                              setActiveSection("documents");
                              openAddDocModal("bill");
                            }}
                            className="w-full p-4 rounded-xl border border-dashed border-slate-200 dark:border-[#22293e] text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-[#151926]"
                          >
                            + Add Bill, PUC, or Insurance Document
                          </button>
                        ) : (
                          <div className="space-y-2">
                            {documents.slice(0, 3).map((doc) => {
                              const meta = DOC_TYPE_MAP[doc.docType] || DOC_TYPE_MAP.other;
                              return (
                                <div
                                  key={doc._id}
                                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white truncate">
                                      {doc.title}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      {meta.short}
                                      {doc.expiryDate ? ` • Exp: ${doc.expiryDate}` : ""}
                                    </div>
                                  </div>
                                  {doc.hasFile && (
                                    <button
                                      onClick={() => handlePreviewDoc(doc)}
                                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#22293e] text-slate-500 hover:text-blue-600 shrink-0"
                                      title="View"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: EMERGENCY CONTACTS */}
              {activeSection === "emergency" && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
                    <div>
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider font-grotesk">
                        SOS Protection • {emergencyContacts.length} / 3 Configured
                      </div>
                      <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                        Emergency Contacts
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Add up to 3 family or friend contacts who can be reached immediately during road emergencies.
                      </p>
                    </div>
                    {emergencyContacts.length < 3 && (
                      <button
                        onClick={openAddContactModal}
                        className="admin-btn-primary text-xs py-2.5 px-4 self-start"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Emergency Contact</span>
                      </button>
                    )}
                  </div>

                  {emergencyContacts.length === 0 ? (
                    <div className="admin-card p-10 text-center space-y-3">
                      <Phone className="w-9 h-9 text-emerald-600 mx-auto" />
                      <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white">
                        No Emergency Contacts Added Yet
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        Add your spouse, parents, siblings, or trusted friends so bystanders can reach them in an emergency while your number stays masked.
                      </p>
                      <button onClick={openAddContactModal} className="admin-btn-primary text-xs py-2 px-5">
                        <Plus className="w-4 h-4" />
                        <span>Add First Contact</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {emergencyContacts.map((ec) => (
                        <div
                          key={ec._id}
                          className="admin-card p-5 space-y-3 flex flex-col justify-between"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{ec.full_name}</span>
                                {ec.is_primary && (
                                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                                )}
                              </div>
                              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                {ec.relationship}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => openEditContactModal(ec)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-[#1a2033]"
                                title="Edit contact"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteContact(ec._id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-[#1a2033]"
                                title="Delete contact"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1 text-xs pt-2 border-t border-slate-100 dark:border-[#1e2436]">
                            <div className="font-mono font-bold text-sm text-slate-800 dark:text-slate-200">
                              {ec.mobile_number}
                            </div>
                            {ec.alternate_mobile_number && (
                              <div className="font-mono text-[11px] text-slate-500">
                                Alt: {ec.alternate_mobile_number}
                              </div>
                            )}
                            {ec.address && (
                              <div className="text-[11px] text-slate-400">{ec.address}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 3: DOCUMENTS (BILL, PUC, INSURANCE, RC/PVC & MORE) */}
              {activeSection === "documents" && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
                    <div>
                      <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider font-grotesk">
                        Digital Document Vault
                      </div>
                      <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                        Vehicle Documents (Bill, PUC, Insurance &amp; RC/PVC)
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Upload and organize your bike/car purchase bill, PUC certificate, insurance policy, RC/PVC smart card, and driving license.
                      </p>
                    </div>
                    <button
                      onClick={() => openAddDocModal("insurance")}
                      className="admin-btn-primary text-xs py-2.5 px-4 self-start"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Document</span>
                    </button>
                  </div>

                  {/* Quick Category Shortcuts */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDocTypeFilter("all")}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold font-grotesk border transition ${
                          docTypeFilter === "all"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white dark:bg-[#121622] border-slate-200 dark:border-[#22293e] text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        All ({documents.length})
                      </button>
                      {DOC_TYPES.map((dt) => {
                        const count = documents.filter((d) => d.docType === dt.key).length;
                        return (
                          <button
                            key={dt.key}
                            type="button"
                            onClick={() => setDocTypeFilter(dt.key)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold font-grotesk border transition ${
                              docTypeFilter === dt.key
                                ? "bg-blue-600 text-white border-blue-600"
                                : "bg-white dark:bg-[#121622] border-slate-200 dark:border-[#22293e] text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {dt.short} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {vehicles.length > 0 && (
                      <select
                        value={docVehicleFilter}
                        onChange={(e) => setDocVehicleFilter(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#121622]"
                      >
                        <option value="all">All Vehicles</option>
                        {vehicles.map((v) => (
                          <option key={v._id} value={v._id}>
                            {v.vehicle_number} {v.vehicle_model ? `(${v.vehicle_model})` : ""}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {filteredDocuments.length === 0 ? (
                    <div className="admin-card p-10 text-center space-y-3">
                      <FileText className="w-9 h-9 text-indigo-600 mx-auto" />
                      <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white">
                        No Documents Found
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        Quickly add your Vehicle/Bike Bill, PUC Certificate, Insurance Policy, or RC/PVC Smart Card below.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 pt-1">
                        <button
                          onClick={() => openAddDocModal("bill")}
                          className="admin-btn-secondary text-xs py-2 px-3.5"
                        >
                          + Add Bill / Invoice
                        </button>
                        <button
                          onClick={() => openAddDocModal("puc")}
                          className="admin-btn-secondary text-xs py-2 px-3.5"
                        >
                          + Add PUC Certificate
                        </button>
                        <button
                          onClick={() => openAddDocModal("insurance")}
                          className="admin-btn-secondary text-xs py-2 px-3.5"
                        >
                          + Add Insurance
                        </button>
                        <button
                          onClick={() => openAddDocModal("rc_pvc")}
                          className="admin-btn-secondary text-xs py-2 px-3.5"
                        >
                          + Add RC / PVC Card
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredDocuments.map((doc) => {
                        const meta = DOC_TYPE_MAP[doc.docType] || DOC_TYPE_MAP.other;
                        const IconComp = meta.icon;
                        return (
                          <div
                            key={doc._id}
                            className="admin-card p-4 sm:p-5 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${meta.badgeClass}`}
                                  >
                                    <IconComp className="w-3 h-3" />
                                    <span>{meta.short}</span>
                                  </span>
                                  {doc.expiryStatus === "expired" && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                      <AlertTriangle className="w-3 h-3" />
                                      Expired
                                    </span>
                                  )}
                                  {doc.expiryStatus === "expiring_soon" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                      Expiring Soon
                                    </span>
                                  )}
                                  {doc.expiryStatus === "valid" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                      Valid
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    onClick={() => openEditDocModal(doc)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-[#1a2033]"
                                    title="Edit document"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteDoc(doc._id)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-[#1a2033]"
                                    title="Delete document"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div>
                                <h3 className="font-grotesk font-extrabold text-sm text-slate-900 dark:text-white">
                                  {doc.title}
                                </h3>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 mt-1">
                                  {doc.vehicleNumber && (
                                    <div>
                                      Vehicle:{" "}
                                      <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                                        {doc.vehicleNumber}
                                      </span>
                                    </div>
                                  )}
                                  {doc.documentNumber && (
                                    <div>
                                      Doc / Policy No.:{" "}
                                      <span className="font-mono font-semibold">
                                        {doc.documentNumber}
                                      </span>
                                    </div>
                                  )}
                                  {doc.providerName && (
                                    <div>Issuer / Dealer: {doc.providerName}</div>
                                  )}
                                  {(doc.issueDate || doc.expiryDate) && (
                                    <div>
                                      {doc.issueDate ? `Issued: ${doc.issueDate}` : ""}
                                      {doc.issueDate && doc.expiryDate ? " • " : ""}
                                      {doc.expiryDate ? `Expires: ${doc.expiryDate}` : ""}
                                    </div>
                                  )}
                                  {doc.notes && (
                                    <div className="text-slate-400 italic">{doc.notes}</div>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e2436] flex items-center justify-between gap-2 text-xs">
                              {doc.hasFile ? (
                                <>
                                  <span className="text-[11px] text-slate-500 truncate">
                                    {doc.fileName}{" "}
                                    {doc.fileSize ? `(${formatBytes(doc.fileSize)})` : ""}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      onClick={() => handlePreviewDoc(doc)}
                                      disabled={previewLoading}
                                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#22293e] bg-slate-50 dark:bg-[#151926] text-xs font-bold text-blue-600 dark:text-blue-400 hover:border-blue-500 inline-flex items-center gap-1"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>View</span>
                                    </button>
                                    <button
                                      onClick={() => handleDownloadDoc(doc)}
                                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#22293e] bg-slate-50 dark:bg-[#151926] text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 inline-flex items-center gap-1"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>Download</span>
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  Metadata saved (no file attached)
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 4: QR SCANNER & ALERT NOTIFICATIONS */}
              {activeSection === "alerts" && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
                    <div>
                      <div className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider font-grotesk">
                        QR Scanner &amp; Live Alerts
                      </div>
                      <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                        QR Scanner &amp; Alert Notifications
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Scan any RideTag QR sticker or inspect all incoming parking, door-open, and emergency notifications on your vehicles.
                      </p>
                    </div>
                    <button
                      onClick={loadDashboard}
                      className="admin-btn-secondary text-xs py-2 px-4 self-start"
                    >
                      Refresh Alerts
                    </button>
                  </div>

                  {/* Built-in QR Scanner Card */}
                  <div className="admin-card p-5 space-y-4 border-blue-200/80 dark:border-blue-900/50">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <QrCode className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="text-sm font-extrabold font-grotesk text-slate-900 dark:text-white">
                            QR Scanner &amp; Sticker Preview
                          </h2>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Scan a vehicle QR sticker using your camera or enter a code (e.g. RT-10001) to open its live alert page.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={cameraActive ? stopCamera : startScannerCamera}
                        className="admin-btn-secondary text-xs py-2 px-3.5 self-start sm:self-center"
                      >
                        <Camera className="w-4 h-4 text-blue-600" />
                        <span>{cameraActive ? "Stop Camera" : "Scan With Camera"}</span>
                      </button>
                    </div>

                    <form onSubmit={handleOpenScannedQr} className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={scannerInput}
                        onChange={(e) => setScannerInput(e.target.value.toUpperCase())}
                        placeholder="Enter or paste QR tag code / scan URL (e.g. RT-10001)"
                        className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono uppercase"
                        required
                      />
                      <button type="submit" className="admin-btn-primary text-xs py-2.5 px-5">
                        <ScanLine className="w-4 h-4" />
                        <span>Open QR Scan Page</span>
                      </button>
                    </form>

                    {cameraActive && (
                      <div className="relative rounded-xl overflow-hidden border border-blue-300 dark:border-blue-800 bg-black max-w-md">
                        <video
                          ref={videoRef}
                          playsInline
                          muted
                          className="w-full max-h-56 object-cover"
                        />
                        <div className="absolute bottom-2 left-2 right-2 text-center text-[11px] font-semibold text-white bg-black/65 rounded-lg py-1 px-2">
                          Point camera at a RideTag QR sticker
                        </div>
                      </div>
                    )}

                    {cameraNote && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                        {cameraNote}
                      </p>
                    )}

                    {vehicles.some((v) => v.tagCode) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        <span className="text-[11px] font-bold text-slate-400 uppercase font-grotesk">
                          Your Linked Stickers:
                        </span>
                        {vehicles
                          .filter((v) => v.tagCode)
                          .map((v) => (
                            <Link
                              key={v._id}
                              to={`/scan/${encodeURIComponent(v.tagCode)}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                            >
                              <span>{v.tagCode}</span>
                              <span className="text-slate-400">({v.vehicle_number})</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Sub-tabs for Alert Notifications / Scan History / Call History */}
                  <div className="flex flex-wrap gap-2">
                    {[
                      {
                        key: "notifications",
                        label: `Alert Notifications (${alertLogs.length})`,
                        icon: BellRing,
                      },
                      {
                        key: "scans",
                        label: `QR Scan History (${recentScans.length})`,
                        icon: ScanLine,
                      },
                      {
                        key: "calls",
                        label: `Masked Call Logs (${callRecords.length})`,
                        icon: PhoneCall,
                      },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setAlertsTab(t.key)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold font-grotesk border transition ${
                          alertsTab === t.key
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white dark:bg-[#121622] border-slate-200 dark:border-[#1e2436] text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        <t.icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Alert Notifications List */}
                  {alertsTab === "notifications" && (
                    <div className="admin-card p-5 space-y-3">
                      {alertLogs.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">
                          No alert notifications received yet.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {alertLogs.map((al) => (
                            <div
                              key={al._id}
                              className="p-4 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                    {al.alertCode}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                    {al.alertType}
                                  </span>
                                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                                    {al.tagCode} {al.vehicleNo ? `• ${al.vehicleNo}` : ""}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Channel: {al.channel} • Status: {al.deliveryStatus} • Sent:{" "}
                                  {al.sentAt}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {al.isAcknowledged ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{al.ownerResponse}</span>
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => handleAcknowledgeAlert(al._id)}
                                    disabled={ackBusyId === al._id}
                                    className="admin-btn-primary text-xs py-1.5 px-3"
                                  >
                                    {ackBusyId === al._id ? "Updating..." : "Acknowledge Alert"}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* QR Scan History */}
                  {alertsTab === "scans" && (
                    <div className="admin-card overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
                            <th className="py-3 px-4">Scan ID</th>
                            <th className="py-3 px-4">QR Tag</th>
                            <th className="py-3 px-4">Vehicle</th>
                            <th className="py-3 px-4">Reason</th>
                            <th className="py-3 px-4">Location</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                          {recentScans.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-400">
                                No QR scans logged yet.
                              </td>
                            </tr>
                          ) : (
                            recentScans.map((sc) => (
                              <tr key={sc._id}>
                                <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                                  {sc.scanCode}
                                </td>
                                <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                                  {sc.tagCode}
                                </td>
                                <td className="py-3 px-4 font-mono">{sc.vehicleNo}</td>
                                <td className="py-3 px-4 font-medium">{sc.reason}</td>
                                <td className="py-3 px-4 text-slate-500">{sc.location}</td>
                                <td className="py-3 px-4">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                    {sc.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-500">
                                  {sc.scannedAt}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Masked Call History */}
                  {alertsTab === "calls" && (
                    <div className="admin-card overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
                            <th className="py-3 px-4">Call ID</th>
                            <th className="py-3 px-4">QR Tag</th>
                            <th className="py-3 px-4">Vehicle</th>
                            <th className="py-3 px-4">Bridge Number</th>
                            <th className="py-3 px-4">Duration</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                          {callRecords.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-400">
                                No masked call logs yet.
                              </td>
                            </tr>
                          ) : (
                            callRecords.map((cr) => (
                              <tr key={cr._id}>
                                <td className="py-3 px-4 font-mono font-bold">{cr.callCode}</td>
                                <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                                  {cr.tagCode}
                                </td>
                                <td className="py-3 px-4 font-mono">{cr.vehicleNo}</td>
                                <td className="py-3 px-4 font-mono">{cr.virtualBridgeNumber}</td>
                                <td className="py-3 px-4">{cr.callDuration}</td>
                                <td className="py-3 px-4">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                    {cr.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-500">
                                  {cr.callTime}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 5: MY VEHICLES & QR */}
              {activeSection === "vehicles" && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
                    <div>
                      <div className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
                        Garage &amp; Stickers
                      </div>
                      <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                        My Vehicles &amp; QR Tags
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Add your vehicles and link RideTag QR sticker codes.
                      </p>
                    </div>
                    <button
                      onClick={openAddVehicleModal}
                      className="admin-btn-primary text-xs py-2.5 px-4 self-start"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Vehicle</span>
                    </button>
                  </div>

                  {vehicles.length === 0 ? (
                    <div className="admin-card p-10 text-center space-y-3">
                      <Car className="w-9 h-9 text-blue-600 mx-auto" />
                      <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white">
                        No Vehicles Registered Yet
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        Add your car, bike, or scooter to link QR stickers and attach vehicle documents.
                      </p>
                      <button onClick={openAddVehicleModal} className="admin-btn-primary text-xs py-2 px-5">
                        Add First Vehicle
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {vehicles.map((v) => (
                        <div
                          key={v._id}
                          className="admin-card p-5 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono font-extrabold text-base text-slate-900 dark:text-white">
                                {v.vehicle_number}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {v.vehicle_type}
                                {v.vehicle_model ? ` • ${v.vehicle_model}` : ""}
                              </div>
                              {v.notes && (
                                <div className="text-[11px] text-slate-400 mt-1">{v.notes}</div>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => openEditVehicleModal(v)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-[#1a2033]"
                                title="Edit vehicle"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {v.tagCode ? (
                                <span
                                  className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40"
                                  title={`QR ${v.tagCode} assigned — vehicle cannot be deleted`}
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleDeleteVehicle(v._id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-[#1a2033]"
                                  title="Delete vehicle"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e2436] flex items-center justify-between text-xs">
                            {v.tagCode ? (
                              <>
                                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                  QR: {v.tagCode} ({v.tagActive ? "Active" : "Pending"})
                                </span>
                                <Link
                                  to={`/scan/${encodeURIComponent(v.tagCode)}`}
                                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <span>Preview Scan Page</span>
                                  <ExternalLink className="w-3 h-3" />
                                </Link>
                              </>
                            ) : (
                              <>
                                <span className="text-slate-400">No QR sticker linked</span>
                                <button
                                  onClick={() => openEditVehicleModal(v)}
                                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                                >
                                  Link QR Sticker
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 6: MY DETAILS (PROFILE) */}
              {activeSection === "profile" && (
                <div className="space-y-5">
                  <div className="pb-4 border-b border-slate-200 dark:border-[#1e2436]">
                    <div className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
                      Account Settings
                    </div>
                    <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                      My Personal &amp; Address Details
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      Update your personal info, blood group, address, and portal password.
                    </p>
                  </div>

                  <div className="admin-card p-6 max-w-3xl">
                    <form onSubmit={handleSaveProfile} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            value={profileForm.full_name}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, full_name: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            Primary Mobile Number
                          </label>
                          <input
                            type="text"
                            value={displayCustomer.mobile_number || ""}
                            disabled
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-slate-100 dark:bg-[#1a2033] text-slate-500 font-mono cursor-not-allowed"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            Alternate Mobile Number
                          </label>
                          <input
                            type="text"
                            value={profileForm.alternate_mobile_number}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                alternate_mobile_number: e.target.value,
                              })
                            }
                            placeholder="Backup mobile number"
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            Email Address
                          </label>
                          <input
                            type="email"
                            value={profileForm.email}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, email: e.target.value })
                            }
                            placeholder="you@example.com"
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            Blood Group
                          </label>
                          <select
                            value={profileForm.blood_group}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, blood_group: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                          >
                            {BLOOD_GROUPS.map((bg) => (
                              <option key={bg || "none"} value={bg}>
                                {bg || "Select blood group"}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            City
                          </label>
                          <input
                            type="text"
                            value={profileForm.city}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, city: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            State
                          </label>
                          <input
                            type="text"
                            value={profileForm.state}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, state: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                            Pincode
                          </label>
                          <input
                            type="text"
                            value={profileForm.pincode}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, pincode: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                          Full Address
                        </label>
                        <input
                          type="text"
                          value={profileForm.address}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, address: e.target.value })
                          }
                          placeholder="House / Flat No., Street, Area"
                          className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                        />
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-[#1e2436] space-y-3">
                        <div className="text-[11px] font-bold font-grotesk uppercase tracking-wider text-slate-400">
                          Change Password (Optional)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <input
                            type="password"
                            value={profileForm.current_password}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                current_password: e.target.value,
                              })
                            }
                            placeholder="Current password"
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                          />
                          <input
                            type="password"
                            value={profileForm.new_password}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                new_password: e.target.value,
                              })
                            }
                            placeholder="New password (min 6 chars)"
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                          />
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="admin-btn-primary text-xs py-2.5 px-6"
                        >
                          {savingProfile ? "Saving Changes..." : "Save Profile Details"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* VEHICLE MODAL */}
      {vehicleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="admin-card w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white">
                {editingVehicle ? "Edit Vehicle & QR Tag" : "Add Vehicle"}
              </h3>
              <button
                onClick={() => setVehicleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleVehicleSubmit} className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Vehicle Number *
                  </label>
                  <input
                    type="text"
                    value={vehicleForm.vehicle_number}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        vehicle_number: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="MH12AB1234"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono uppercase"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Vehicle Type
                  </label>
                  <select
                    value={vehicleForm.vehicle_type}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  >
                    <option value="Car">Car</option>
                    <option value="Bike">Bike</option>
                    <option value="Scooter">Scooter</option>
                    <option value="SUV">SUV</option>
                    <option value="Auto">Auto</option>
                    <option value="Commercial">Commercial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Model
                  </label>
                  <input
                    type="text"
                    value={vehicleForm.vehicle_model}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, vehicle_model: e.target.value })
                    }
                    placeholder="Swift / Activa 6G"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  />
                </div>
              </div>

              {/* QR Sticker Scanner / Assignment Lock */}
              {editingVehicle?.tagCode ? (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                    <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Assigned QR: <span className="font-mono">{editingVehicle.tagCode}</span>
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Locked (Permanent)
                  </span>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-[11px] font-bold font-grotesk uppercase tracking-wider text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Scan or Link QR Sticker (Optional)</span>
                    </div>
                    <button
                      type="button"
                      onClick={modalCameraActive ? stopModalCamera : startModalCamera}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-[11px] font-bold font-grotesk inline-flex items-center gap-1.5 hover:border-blue-500 self-start"
                    >
                      <Camera className="w-3.5 h-3.5 text-blue-600" />
                      <span>{modalCameraActive ? "Stop Camera" : "Scan With Camera"}</span>
                    </button>
                  </div>

                  {modalVerifiedQr ? (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-mono">{modalVerifiedQr.tagCode}</span>
                        <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#151926] border border-emerald-200 dark:border-emerald-800">
                          Verified
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setModalVerifiedQr(null);
                          setVehicleForm((p) => ({ ...p, tagCode: "" }));
                          setModalQrError("");
                        }}
                        className="text-[11px] text-slate-500 hover:text-rose-600 font-semibold"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={vehicleForm.tagCode}
                        onChange={(e) =>
                          setVehicleForm({
                            ...vehicleForm,
                            tagCode: e.target.value.toUpperCase(),
                          })
                        }
                        placeholder="Scan or enter QR code (e.g. RT-10005)"
                        className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono uppercase"
                      />
                      <button
                        type="button"
                        onClick={() => verifyVehicleModalQr(vehicleForm.tagCode)}
                        disabled={modalVerifyingQr || !vehicleForm.tagCode.trim()}
                        className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold font-grotesk"
                      >
                        {modalVerifyingQr ? "Checking..." : "Verify QR"}
                      </button>
                    </div>
                  )}

                  {modalCameraActive && (
                    <div className="relative rounded-xl overflow-hidden border border-blue-300 dark:border-blue-800 bg-black">
                      <video
                        ref={modalVideoRef}
                        playsInline
                        muted
                        className="w-full max-h-44 object-cover"
                      />
                      <div className="absolute bottom-2 left-2 right-2 text-center text-[11px] font-semibold text-white bg-black/65 rounded-lg py-1 px-2">
                        Point camera at the RideTag QR sticker
                      </div>
                    </div>
                  )}

                  {modalCameraNote && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                      {modalCameraNote}
                    </p>
                  )}

                  {modalQrError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      {modalQrError}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={vehicleForm.notes}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, notes: e.target.value })}
                  placeholder="Color, chassis note, etc."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVehicleModalOpen(false)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={vehicleBusy}
                  className="admin-btn-primary text-xs py-2 px-5"
                >
                  {vehicleBusy ? "Saving..." : editingVehicle ? "Save Changes" : "Add Vehicle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EMERGENCY CONTACT MODAL */}
      {contactModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="admin-card w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white">
                {editingContact ? "Edit Emergency Contact" : "Add Emergency Contact"}
              </h3>
              <button
                onClick={() => setContactModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleContactSubmit} className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Contact Name *
                  </label>
                  <input
                    type="text"
                    value={contactForm.full_name}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, full_name: e.target.value })
                    }
                    placeholder="Family member name"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    value={contactForm.mobile_number}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, mobile_number: e.target.value })
                    }
                    placeholder="9876543211"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Alternate Mobile
                  </label>
                  <input
                    type="text"
                    value={contactForm.alternate_mobile_number}
                    onChange={(e) =>
                      setContactForm({
                        ...contactForm,
                        alternate_mobile_number: e.target.value,
                      })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Relationship
                  </label>
                  <select
                    value={contactForm.relationship}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, relationship: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  >
                    {EMERGENCY_RELATIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                  Address (Optional)
                </label>
                <input
                  type="text"
                  value={contactForm.address}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, address: e.target.value })
                  }
                  placeholder="City / address"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactForm.is_primary}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, is_primary: e.target.checked })
                  }
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Mark as Primary Emergency Contact</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContactModalOpen(false)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contactBusy}
                  className="admin-btn-primary text-xs py-2 px-5"
                >
                  {contactBusy ? "Saving..." : editingContact ? "Save Contact" : "Add Contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DOCUMENT UPLOAD / EDIT MODAL */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="admin-card w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between sticky top-0 bg-white dark:bg-[#121622] z-10">
              <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white">
                {editingDoc ? "Edit Vehicle Document" : "Upload Vehicle Document"}
              </h3>
              <button
                onClick={() => setDocModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDocSubmit} className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Document Category *
                  </label>
                  <select
                    value={docForm.docType}
                    onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  >
                    {DOC_TYPES.map((dt) => (
                      <option key={dt.key} value={dt.key}>
                        {dt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Linked Vehicle (Optional)
                  </label>
                  <select
                    value={docForm.vehicle_id}
                    onChange={(e) => setDocForm({ ...docForm, vehicle_id: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  >
                    <option value="">General / All Vehicles</option>
                    {vehicles.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.vehicle_number} {v.vehicle_model ? `(${v.vehicle_model})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    value={docForm.title}
                    onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                    placeholder="e.g. Honda Activa Purchase Bill / Comprehensive Insurance 2026 / PUC"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Document / Policy / Invoice No.
                  </label>
                  <input
                    type="text"
                    value={docForm.documentNumber}
                    onChange={(e) =>
                      setDocForm({ ...docForm, documentNumber: e.target.value })
                    }
                    placeholder="e.g. POL-982341 / INV-102"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Issuer / Insurer / Dealer
                  </label>
                  <input
                    type="text"
                    value={docForm.providerName}
                    onChange={(e) =>
                      setDocForm({ ...docForm, providerName: e.target.value })
                    }
                    placeholder="e.g. HDFC Ergo / Honda Showroom / RTO"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={docForm.issueDate}
                    onChange={(e) => setDocForm({ ...docForm, issueDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Expiry Date (for PUC / Insurance)
                  </label>
                  <input
                    type="date"
                    value={docForm.expiryDate}
                    onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                  Upload File (PDF, JPG, PNG, WEBP — max 5 MB)
                </label>
                <div className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-[#2a334a] bg-slate-50 dark:bg-[#151926] space-y-2">
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={handleDocFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-950/60 dark:file:text-blue-300 hover:file:bg-blue-100 cursor-pointer"
                  />
                  {docForm.fileName && !docForm.removeFile && (
                    <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                      <span>Selected: {docForm.fileName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDocForm((p) => ({
                            ...p,
                            fileName: "",
                            mimeType: "",
                            fileData: "",
                            removeFile: Boolean(editingDoc?.hasFile),
                          }))
                        }
                        className="text-rose-500 hover:underline"
                      >
                        Remove File
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={docForm.notes}
                  onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
                  placeholder="Premium amount, showroom details, renewal reminder..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={docBusy}
                  className="admin-btn-primary text-xs py-2 px-5"
                >
                  {docBusy ? "Saving..." : editingDoc ? "Update Document" : "Save Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DOCUMENT PREVIEW MODAL */}
      {previewState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="admin-card w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white truncate">
                  {previewState.doc.title}
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  {previewState.doc.fileName}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleDownloadDoc(previewState.doc)}
                  className="admin-btn-secondary text-xs py-1.5 px-3"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  onClick={closePreview}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 dark:bg-[#0c0f17] p-4 flex items-center justify-center min-h-[400px]">
              {previewState.mimeType?.includes("pdf") ? (
                <iframe
                  src={previewState.blobUrl}
                  title={previewState.doc.title}
                  className="w-full h-[70vh] rounded-xl border border-slate-200 dark:border-[#1e2436] bg-white"
                />
              ) : (
                <img
                  src={previewState.blobUrl}
                  alt={previewState.doc.title}
                  className="max-w-full max-h-[70vh] rounded-xl object-contain shadow-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
