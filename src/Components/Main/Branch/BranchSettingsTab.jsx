import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CloseIcon from '@mui/icons-material/Close';
import EventIcon from '@mui/icons-material/Event';
import { IconButton, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import useSubscriptionModules, { PremiumBadge } from '../../../Hooks/useSubscriptionModules';
import Dropdown from "../../Dropdown/Dropdown";
import MultiDropdown from "../../Dropdown/MultiDropdown";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import LoadingSpinner from "../../../Pages/Custom/LoadingSpinner";
import WarningModal from "../../../Pages/Custom/WarningModal";
import AlertMessage from "../../../Pages/Custom/AlertMessage";
import DeleteModal from "../../../Pages/Custom/DeleteModal";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Main/Branch/branchsettingstab.scss";

const ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_SHORT = { Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat", Sunday: "Sun" };

const calculateRoundOff = (val, type) => {
  const num = parseFloat(val) || 0;
  let res = num;
  switch (type) {
    case "round_up":
      res = Math.ceil(num);
      break;
    case "round_down":
      res = Math.floor(num);
      break;
    case "nearest_integer":
      res = Math.round(num);
      break;
    case "nearest_05":
      res = Math.round(num * 20) / 20;
      break;
    case "nearest_10":
      res = Math.round(num * 10) / 10;
      break;
    default:
      res = Math.ceil(num);
      break;
  }
  return Math.round(res * 100) / 100;
};

const getOptionWiseExamples = (type) => {
  const sampleAmounts = type === "nearest_integer"
    ? [12.52, 12.49]
    : type === "round_down"
      ? [12.52, 12.99]
      : type === "nearest_05"
        ? [12.52, 12.58]
        : type === "nearest_10"
          ? [12.52, 12.57]
          : [12.52, 12.01];

  return sampleAmounts.map(raw => ({
    raw,
    rounded: calculateRoundOff(raw, type)
  }));
};

const DEFAULT_RESERVATION_SETTINGS = {
  defaultDurationMinutes: 90,
  bufferMinutes: 15,
  holdPendingSlots: true,
  allowCustomerTablePick: true,
  posWarningMinutesBefore: 60,
  noShowGraceMinutes: 15,
};

const RESERVATION_NUMERIC_FIELDS = [
  { key: "defaultDurationMinutes", labelKey: "defaultslotdurationmins", min: 15, max: 480, defaultValue: DEFAULT_RESERVATION_SETTINGS.defaultDurationMinutes },
  { key: "bufferMinutes", labelKey: "buffertimebetweenbookings", min: 0, max: 180, defaultValue: DEFAULT_RESERVATION_SETTINGS.bufferMinutes },
  { key: "posWarningMinutesBefore", labelKey: "poswalkinwarningmins", min: 0, max: 240, defaultValue: DEFAULT_RESERVATION_SETTINGS.posWarningMinutesBefore },
  { key: "noShowGraceMinutes", labelKey: "noshowgracemins", min: 0, max: 120, defaultValue: DEFAULT_RESERVATION_SETTINGS.noShowGraceMinutes },
];

const normalizeReservationSettings = (rawRes) => {
  const raw = rawRes && typeof rawRes === "object" ? rawRes : {};
  const toInt = (val, def, min = 0, max = Infinity) => {
    if (val === "" || val === null || val === undefined) return def;
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) return def;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };
  return {
    defaultDurationMinutes: toInt(raw.defaultDurationMinutes, DEFAULT_RESERVATION_SETTINGS.defaultDurationMinutes, 15, 480),
    bufferMinutes: toInt(raw.bufferMinutes, DEFAULT_RESERVATION_SETTINGS.bufferMinutes, 0, 180),
    holdPendingSlots: raw.holdPendingSlots !== undefined ? Boolean(raw.holdPendingSlots) : DEFAULT_RESERVATION_SETTINGS.holdPendingSlots,
    allowCustomerTablePick: raw.allowCustomerTablePick !== undefined ? Boolean(raw.allowCustomerTablePick) : DEFAULT_RESERVATION_SETTINGS.allowCustomerTablePick,
    posWarningMinutesBefore: toInt(raw.posWarningMinutesBefore, DEFAULT_RESERVATION_SETTINGS.posWarningMinutesBefore, 0, 240),
    noShowGraceMinutes: toInt(raw.noShowGraceMinutes, DEFAULT_RESERVATION_SETTINGS.noShowGraceMinutes, 0, 120),
  };
};

/** Normalizes GET response for branch settings. */
const normalizeBranchSetting = (payload) => {
  const raw = payload?.branchSetting ?? payload?.branchsetting ?? payload;
  const asBool = (v, fallback = false) =>
    typeof v === "boolean" ? v : fallback;

  const defaultTypes = [
    { ordertypeid: 1, ordertypename: "Delivery", isEnabled: false, taxes: [] },
    { ordertypeid: 2, ordertypename: "Pickup", isEnabled: false, taxes: [] },
    { ordertypeid: 3, ordertypename: "Takeaway", isEnabled: false, taxes: [] },
    { ordertypeid: 4, ordertypename: "Dine-in", isEnabled: false, taxes: [] },
  ];

  if (!raw || typeof raw !== "object") {
    return {
      pos: false,
      tablereservation: false,
      reservationSettings: { ...DEFAULT_RESERVATION_SETTINGS },
      assigntochef: false,
      showbranchonuserside: true,
      roundoff: false,
      roundoffType: "round_up",
      taxes: [],
      taxApplicationMode: "apply_all",
      itemTaxOverridesBranch: true,
      itemTaxOverridesOrderType: true,
      orderTypeTaxOverridesBranch: true,
      ordertypes: defaultTypes,
      afterHoursOrdering: {
        status: false,
        allowedOrderTypes: []
      },
      additionalCharges: [],
      specialDayCharges: []
    };
  }

  const payloadTypes = Array.isArray(raw.ordertypes) ? raw.ordertypes : [];
  const normalizedOrderTypes = defaultTypes.map(def => {
    const matched = payloadTypes.find(t => t.ordertypename?.toLowerCase() === def.ordertypename.toLowerCase());
    if (matched) {
      return {
        ordertypeid: matched.ordertypeid || def.ordertypeid,
        ordertypename: matched.ordertypename,
        isEnabled: asBool(matched.isEnabled, false),
        taxes: Array.isArray(matched.taxes) ? matched.taxes.map(t => ({ taxid: t.taxid, taxname: t.taxname })) : []
      };
    }
    return def;
  });

  const payloadCharges = Array.isArray(raw.additionalCharges) ? raw.additionalCharges : [];
  const normalizedCharges = payloadCharges.map((chg, idx) => ({
    chargeid: chg.chargeid || (idx + 1),
    chargename: chg.chargename || "",
    chargetype: chg.chargetype || "percentage",
    chargevalue: typeof chg.chargevalue === "number" ? chg.chargevalue : parseFloat(chg.chargevalue) || 0,
    applicationtiming: chg.applicationtiming || "before_tax",
    applicableDays: Array.isArray(chg.applicableDays) && chg.applicableDays.length > 0
      ? chg.applicableDays
      : ALL_DAYS,
    status: typeof chg.status === "boolean" ? chg.status : true,
  }));

  const payloadSpecial = Array.isArray(raw.specialDayCharges) ? raw.specialDayCharges : [];
  const normalizedSpecial = payloadSpecial.map((chg, idx) => ({
    specialdayid: chg.specialdayid || (idx + 1),
    eventname: chg.eventname || "",
    startDate: chg.startDate || "",
    endDate: chg.endDate || chg.startDate || "",
    chargetype: chg.chargetype || "percentage",
    chargevalue: typeof chg.chargevalue === "number" ? chg.chargevalue : parseFloat(chg.chargevalue) || 0,
    applicationtiming: chg.applicationtiming || "before_tax",
    status: typeof chg.status === "boolean" ? chg.status : true,
  }));

  const rawRoundOff = raw.roundoff;
  const roundoffStatus = typeof rawRoundOff === "object" && rawRoundOff !== null
    ? asBool(rawRoundOff.status, false)
    : asBool(rawRoundOff ?? raw.isRoundOff, false);
  const roundoffType = typeof rawRoundOff === "object" && rawRoundOff !== null
    ? (rawRoundOff.roundoffType || rawRoundOff.roundofftype || "round_up")
    : (raw.roundoffType || raw.roundOffType || "round_up");

  const rawAfterHours = raw.afterHoursOrdering || {};
  const normalizedAfterHours = {
    status: asBool(rawAfterHours.status, false),
    allowedOrderTypes: Array.isArray(rawAfterHours.allowedOrderTypes) ? rawAfterHours.allowedOrderTypes : []
  };

  return {
    pos: asBool(raw.pos, false),
    tablereservation: asBool(raw.tablereservation, false),
    reservationSettings: normalizeReservationSettings(raw.reservationSettings),
    assigntochef: asBool(raw.assigntochef ?? raw.assignToChef, false),
    showbranchonuserside: asBool(raw.showbranchonuserside ?? raw.showBranchOnUserSide, true),
    roundoff: roundoffStatus,
    roundoffType,
    taxes: Array.isArray(raw.taxes) ? raw.taxes.map(t => ({ taxid: t.taxid, taxname: t.taxname })) : [],
    taxApplicationMode: raw.taxApplicationMode || "apply_all",
    itemTaxOverridesBranch: asBool(raw.itemTaxOverridesBranch, true),
    itemTaxOverridesOrderType: asBool(raw.itemTaxOverridesOrderType, true),
    orderTypeTaxOverridesBranch: asBool(raw.orderTypeTaxOverridesBranch, true),
    inclusiveTaxIncreasesPrice: asBool(raw.inclusiveTaxIncreasesPrice, false),
    ordertypes: normalizedOrderTypes,
    afterHoursOrdering: normalizedAfterHours,
    additionalCharges: normalizedCharges,
    specialDayCharges: normalizedSpecial
  };
};

const responseHasBranchSettingDoc = (data) =>
  !!(data?.branchSetting && typeof data.branchSetting === "object");

const BranchSettingsTab = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { logoutUser, ownerId } = useAuth();
  const { translations } = useLanguage();
  const { canEdit } = usePermissions();
  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
  const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
  const token = localStorage.getItem(tokenName);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [taxList, setTaxList] = useState([]);

  const defaultTypes = [
    { ordertypeid: 1, ordertypename: "Delivery", isEnabled: false, taxes: [] },
    { ordertypeid: 2, ordertypename: "Pickup", isEnabled: false, taxes: [] },
    { ordertypeid: 3, ordertypename: "Takeaway", isEnabled: false, taxes: [] },
    { ordertypeid: 4, ordertypename: "Dine-in", isEnabled: false, taxes: [] },
  ];

  const emptySetting = {
    pos: false,
    tablereservation: false,
    reservationSettings: { ...DEFAULT_RESERVATION_SETTINGS },
    assigntochef: false,
    showbranchonuserside: true,
    roundoff: false,
    roundoffType: "round_up",
    taxes: [],
    taxApplicationMode: "apply_all",
    itemTaxOverridesBranch: true,
    itemTaxOverridesOrderType: true,
    orderTypeTaxOverridesBranch: true,
    inclusiveTaxIncreasesPrice: false,
    ordertypes: defaultTypes,
    afterHoursOrdering: {
      status: false,
      allowedOrderTypes: []
    },
    additionalCharges: [],
    specialDayCharges: []
  };

  const [branchSetting, setBranchSetting] = useState(emptySetting);
  const [savedBranchSetting, setSavedBranchSetting] = useState(emptySetting);
  const [warningMessage, setWarningMessage] = useState("");
  const [showWarning, setShowWarning] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [branchCountry, setBranchCountry] = useState("");
  const [branchCurrency, setBranchCurrency] = useState(null);

  // Modal State for Regular Additional Charge Add/Edit
  const [isChargeModalOpen, setIsChargeModalOpen] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    chargeid: null,
    chargename: "",
    chargetype: "percentage",
    chargevalue: "",
    applicationtiming: "before_tax",
    applicableDays: [...ALL_DAYS],
    status: true,
  });
  const [chargeToDelete, setChargeToDelete] = useState(null);
  const [isDeleteChargeModalOpen, setIsDeleteChargeModalOpen] = useState(false);

  // Modal State for Special Day / Holiday Charge Add/Edit
  const [isSpecialModalOpen, setIsSpecialModalOpen] = useState(false);
  const [specialForm, setSpecialForm] = useState({
    specialdayid: null,
    eventname: "",
    startDate: "",
    endDate: "",
    chargetype: "percentage",
    chargevalue: "",
    applicationtiming: "before_tax",
    status: true,
  });
  const [specialToDelete, setSpecialToDelete] = useState(null);
  const [isDeleteSpecialModalOpen, setIsDeleteSpecialModalOpen] = useState(false);

  const fetchBranchSetting = useCallback(
    async ({ showLoading = true } = {}) => {
      if (!CheckToken(token, logoutUser, navigate)) return;

      if (showLoading) setLoading(true);
      try {
        const response = await fetch(
          `${adminPanelBackendPath}/Owner/Main/GetBranchSetting/${ownerId}/${id}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
              "x-user": "admin",
            },
          },
        );
        const data = await response.json();
        if (HandleUnauthorized(data, logoutUser, navigate)) return;

        if (response.ok) {
          const normalized = normalizeBranchSetting(data);
          setBranchSetting(normalized);
          setSavedBranchSetting(normalized);
          setBranchCountry(data.countryname || "");
          setBranchCurrency(data);
        } else {
          const errorMessages = {
            "Owner not found": translations.ownernotfound,
            "Branch not found": translations.branchnotfound,
            "Branch setting not found": translations.branchsettingnotfound,
          };
          setWarningMessage(
            errorMessages[data.message] || translations.servererror,
          );
          setShowWarning(true);
        }
      } catch {
        setWarningMessage(translations.servererror);
        setShowWarning(true);
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [
      adminPanelBackendPath,
      ownerId,
      id,
      token,
      logoutUser,
      navigate,
      translations,
    ],
  );

  const { hasTableReservationAccess } = useSubscriptionModules();

  useEffect(() => {
    fetchBranchSetting();
  }, [fetchBranchSetting]);

  const persistBranchSetting = useCallback(async (overrideSetting = null) => {
    if (!CheckToken(token, logoutUser, navigate)) return false;

    const currentData = overrideSetting || branchSetting;

    if (currentData.afterHoursOrdering?.status && (!currentData.afterHoursOrdering?.allowedOrderTypes || currentData.afterHoursOrdering.allowedOrderTypes.length === 0)) {
      setWarningMessage(translations.atleastoneafterhoursordertype);
      setShowWarning(true);
      return false;
    }

    setSaving(true);
    setSuccessMessage("");
    try {
      const finalOrderTypes = (currentData.ordertypes || []).map(ot => {
        if (!ot.isEnabled) {
          return { ...ot, taxes: [] };
        }
        return ot;
      });

      const response = await fetch(
        `${adminPanelBackendPath}/Owner/Main/UpdateBranchSetting/${ownerId}/${id}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          },
          body: JSON.stringify({
            pos: currentData.pos,
            tablereservation: hasTableReservationAccess ? currentData.tablereservation : false,
            reservationSettings: normalizeReservationSettings(currentData.reservationSettings),
            assigntochef: currentData.assigntochef,
            showbranchonuserside: currentData.showbranchonuserside !== undefined ? currentData.showbranchonuserside : true,
            roundoff: currentData.roundoff
              ? { status: true, roundoffType: currentData.roundoffType || "round_up" }
              : { status: false },
            taxes: currentData.taxes,
            taxApplicationMode: currentData.taxApplicationMode,
            itemTaxOverridesBranch: currentData.itemTaxOverridesBranch,
            itemTaxOverridesOrderType: currentData.itemTaxOverridesOrderType,
            orderTypeTaxOverridesBranch: currentData.orderTypeTaxOverridesBranch,
            inclusiveTaxIncreasesPrice: currentData.inclusiveTaxIncreasesPrice,
            ordertypes: finalOrderTypes,
            afterHoursOrdering: {
              status: !!currentData.afterHoursOrdering?.status,
              allowedOrderTypes: Array.isArray(currentData.afterHoursOrdering?.allowedOrderTypes)
                ? currentData.afterHoursOrdering.allowedOrderTypes
                : []
            },
            additionalCharges: currentData.additionalCharges || [],
            specialDayCharges: currentData.specialDayCharges || []
          }),
        },
      );
      const data = await response.json();
      if (HandleUnauthorized(data, logoutUser, navigate)) return false;

      if (response.ok) {
        const doc = typeof data === "object" ? data : null;
        const next = responseHasBranchSettingDoc(doc)
          ? normalizeBranchSetting(doc)
          : { ...currentData, ordertypes: finalOrderTypes };
        setBranchSetting(next);
        setSavedBranchSetting(next);
        setSuccessMessage(translations.branchsettingupdatesuccess);
        return true;
      }

      const errorMessages = {
        "Owner not found": translations.ownernotfound,
        "Branch not found": translations.branchnotfound,
        "Branch setting not found": translations.branchsettingnotfound,
      };
      setWarningMessage(
        errorMessages[data.message] || translations.servererror,
      );
      setShowWarning(true);
      return false;
    } catch {
      setWarningMessage(translations.servererror);
      setShowWarning(true);
      return false;
    } finally {
      setSaving(false);
    }
  }, [
    adminPanelBackendPath,
    ownerId,
    id,
    token,
    logoutUser,
    navigate,
    translations,
    branchSetting,
  ]);

  const fetchTaxes = useCallback(async () => {
    try {
      const response = await fetch(`${adminPanelBackendPath}/Owner/System/GetTaxes_statustrue/${ownerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
      });
      const result = await response.json();
      if (HandleUnauthorized(result, logoutUser, navigate)) return;
      if (response.ok) setTaxList(result);
    } catch (err) {
      console.log("Error fetching taxes:", err);
    }
  }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate]);

  useEffect(() => {
    fetchTaxes();
  }, [fetchTaxes]);

  const isDirty = JSON.stringify(branchSetting) !== JSON.stringify(savedBranchSetting);

  const handleCancelEdit = () => {
    setBranchSetting(savedBranchSetting);
  };

  const handleUpdateClick = async () => {
    await persistBranchSetting();
  };

  const handleToggle = (field) => (_, checked) => {
    if (saving) return;
    if (field === "tablereservation" && !hasTableReservationAccess) return;
    setBranchSetting((prev) => ({ ...prev, [field]: checked }));
  };

  const handleReservationNumberChange = (fieldKey) => (e) => {
    const raw = e.target.value;
    if (raw === "") {
      setBranchSetting((prev) => ({
        ...prev,
        reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), [fieldKey]: "" },
      }));
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    setBranchSetting((prev) => ({
      ...prev,
      reservationSettings: {
        ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS),
        [fieldKey]: Math.max(0, Math.floor(parsed)),
      },
    }));
  };

  const handleReservationNumberBlur = (field) => () => {
    setBranchSetting((prev) => {
      const res = prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS;
      const raw = res[field.key];
      const parsed = raw === "" || raw === null || raw === undefined ? NaN : Number(raw);
      const clamped = Number.isFinite(parsed)
        ? Math.min(field.max, Math.max(field.min, Math.round(parsed)))
        : field.defaultValue;
      if (clamped === raw) return prev;
      return {
        ...prev,
        reservationSettings: { ...res, [field.key]: clamped },
      };
    });
  };

  const handleTaxSelection = (value) => {
    setBranchSetting(prev => ({
      ...prev,
      taxes: value?.map(tax => {
        const originalTax = taxList.find(t => t.taxid === tax.value);
        return {
          taxid: tax.value,
          taxname: originalTax ? originalTax.taxname : tax.label.split(' (')[0]
        };
      }) || []
    }));
  };

  const handleOrderTypeToggle = (ordertypeid, isEnabled) => {
    setBranchSetting(prev => ({
      ...prev,
      ordertypes: prev.ordertypes.map(ot =>
        ot.ordertypeid === ordertypeid ? { ...ot, isEnabled } : ot
      )
    }));
  };

  const handleOrderTypeTaxSelection = (ordertypeid, value) => {
    setBranchSetting(prev => ({
      ...prev,
      ordertypes: prev.ordertypes.map(ot =>
        ot.ordertypeid === ordertypeid
          ? {
            ...ot,
            taxes: value?.map(tax => {
              const originalTax = taxList.find(t => t.taxid === tax.value);
              return {
                taxid: tax.value,
                taxname: originalTax ? originalTax.taxname : tax.label.split(' (')[0]
              };
            }) || []
          }
          : ot
      )
    }));
  };

  const handleAfterHoursStatusToggle = (checked) => {
    setBranchSetting(prev => {
      let allowed = prev.afterHoursOrdering?.allowedOrderTypes || [];
      if (checked && allowed.length === 0) {
        allowed = (prev.ordertypes || [])
          .filter(ot => ot.isEnabled)
          .map(ot => ot.ordertypename);
      }
      return {
        ...prev,
        afterHoursOrdering: {
          ...(prev.afterHoursOrdering || {}),
          status: checked,
          allowedOrderTypes: allowed
        }
      };
    });
  };

  const handleAfterHoursTypeToggle = (typeName) => {
    setBranchSetting(prev => {
      const currentAllowed = prev.afterHoursOrdering?.allowedOrderTypes || [];
      const isSelected = currentAllowed.includes(typeName);
      const nextAllowed = isSelected
        ? currentAllowed.filter(t => t !== typeName)
        : [...currentAllowed, typeName];
      return {
        ...prev,
        afterHoursOrdering: {
          ...(prev.afterHoursOrdering || {}),
          allowedOrderTypes: nextAllowed
        }
      };
    });
  };

  // --- Regular Additional Charges Handlers ---
  const handleOpenAddCharge = () => {
    const existingIds = (branchSetting.additionalCharges || []).map(c => Number(c.chargeid) || 0);
    const nextId = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1;
    setChargeForm({
      chargeid: nextId,
      chargename: "",
      chargetype: "percentage",
      chargevalue: "",
      applicationtiming: "before_tax",
      applicableDays: [...ALL_DAYS],
      status: true,
    });
    setIsChargeModalOpen(true);
  };

  const handleOpenEditCharge = (chg) => {
    setChargeForm({
      chargeid: chg.chargeid,
      chargename: chg.chargename,
      chargetype: chg.chargetype,
      chargevalue: chg.chargevalue,
      applicationtiming: chg.applicationtiming,
      applicableDays: Array.isArray(chg.applicableDays) && chg.applicableDays.length > 0 ? [...chg.applicableDays] : [...ALL_DAYS],
      status: chg.status !== false,
    });
    setIsChargeModalOpen(true);
  };

  const handleSaveCharge = () => {
    if (!chargeForm.chargename.trim()) {
      setWarningMessage(translations.chargenameisrequired);
      setShowWarning(true);
      return;
    }
    const parsedVal = parseFloat(chargeForm.chargevalue);
    if (isNaN(parsedVal) || parsedVal < 0) {
      setWarningMessage(translations.validpositivepriceisrequired);
      setShowWarning(true);
      return;
    }
    if (chargeForm.chargetype === "percentage" && parsedVal > 99) {
      setWarningMessage(translations.percentagecannotexceed99);
      setShowWarning(true);
      return;
    }
    if (!chargeForm.applicableDays || chargeForm.applicableDays.length === 0) {
      setWarningMessage(translations.selectatleastoneapplicableday);
      setShowWarning(true);
      return;
    }

    const newCharge = {
      ...chargeForm,
      chargename: chargeForm.chargename.trim(),
      chargevalue: parsedVal,
    };

    const existingIdx = (branchSetting.additionalCharges || []).findIndex(c => c.chargeid === newCharge.chargeid);
    let updatedList = [];
    if (existingIdx >= 0) {
      updatedList = [...(branchSetting.additionalCharges || [])];
      updatedList[existingIdx] = newCharge;
    } else {
      updatedList = [...(branchSetting.additionalCharges || []), newCharge];
    }
    const updatedSetting = { ...branchSetting, additionalCharges: updatedList };

    setBranchSetting(updatedSetting);
    setIsChargeModalOpen(false);
    persistBranchSetting(updatedSetting);
  };

  const handleToggleChargeDay = (day) => {
    setChargeForm(prev => {
      const current = prev.applicableDays || [];
      if (current.includes(day)) {
        return { ...prev, applicableDays: current.filter(d => d !== day) };
      } else {
        return { ...prev, applicableDays: [...current, day] };
      }
    });
  };

  const handleToggleAllDays = () => {
    setChargeForm(prev => {
      const current = prev.applicableDays || [];
      if (current.length === ALL_DAYS.length) {
        return { ...prev, applicableDays: [] };
      } else {
        return { ...prev, applicableDays: [...ALL_DAYS] };
      }
    });
  };

  const handleToggleChargeStatus = (chargeid, currentStatus) => {
    const updatedList = (branchSetting.additionalCharges || []).map(c =>
      c.chargeid === chargeid ? { ...c, status: !currentStatus } : c
    );
    const updatedSetting = { ...branchSetting, additionalCharges: updatedList };
    setBranchSetting(updatedSetting);
    persistBranchSetting(updatedSetting);
  };

  const handleOpenDeleteCharge = (chg) => {
    setChargeToDelete(chg);
    setIsDeleteChargeModalOpen(true);
  };

  const handleConfirmDeleteCharge = () => {
    if (!chargeToDelete) return;
    const updatedList = (branchSetting.additionalCharges || []).filter(c => c.chargeid !== chargeToDelete.chargeid);
    const updatedSetting = { ...branchSetting, additionalCharges: updatedList };
    setBranchSetting(updatedSetting);
    setIsDeleteChargeModalOpen(false);
    setChargeToDelete(null);
    persistBranchSetting(updatedSetting);
  };

  // --- Special Days & Holiday Charges Handlers ---
  const handleOpenAddSpecial = () => {
    const existingIds = (branchSetting.specialDayCharges || []).map(s => Number(s.specialdayid) || 0);
    const nextId = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1;
    setSpecialForm({
      specialdayid: nextId,
      eventname: "",
      startDate: "",
      endDate: "",
      chargetype: "percentage",
      chargevalue: "",
      applicationtiming: "before_tax",
      status: true,
    });
    setIsSpecialModalOpen(true);
  };

  const handleOpenEditSpecial = (chg) => {
    setSpecialForm({
      specialdayid: chg.specialdayid,
      eventname: chg.eventname,
      startDate: chg.startDate || "",
      endDate: chg.endDate || chg.startDate || "",
      chargetype: chg.chargetype,
      chargevalue: chg.chargevalue,
      applicationtiming: chg.applicationtiming,
      status: chg.status !== false,
    });
    setIsSpecialModalOpen(true);
  };

  const handleSaveSpecial = () => {
    if (!specialForm.eventname.trim()) {
      setWarningMessage(translations.specialchargenameisrequired);
      setShowWarning(true);
      return;
    }
    if (!specialForm.startDate) {
      setWarningMessage(translations.startdateisrequired);
      setShowWarning(true);
      return;
    }
    const parsedVal = parseFloat(specialForm.chargevalue);
    if (isNaN(parsedVal) || parsedVal < 0) {
      setWarningMessage(translations.validpositivepriceisrequired);
      setShowWarning(true);
      return;
    }
    if (specialForm.chargetype === "percentage" && parsedVal > 99) {
      setWarningMessage(translations.percentagecannotexceed99);
      setShowWarning(true);
      return;
    }

    const newSpecial = {
      ...specialForm,
      eventname: specialForm.eventname.trim(),
      endDate: specialForm.endDate || specialForm.startDate,
      chargevalue: parsedVal,
    };

    const existingIdx = (branchSetting.specialDayCharges || []).findIndex(s => s.specialdayid === newSpecial.specialdayid);
    let updatedList = [];
    if (existingIdx >= 0) {
      updatedList = [...(branchSetting.specialDayCharges || [])];
      updatedList[existingIdx] = newSpecial;
    } else {
      updatedList = [...(branchSetting.specialDayCharges || []), newSpecial];
    }
    const updatedSetting = { ...branchSetting, specialDayCharges: updatedList };

    setBranchSetting(updatedSetting);
    setIsSpecialModalOpen(false);
    persistBranchSetting(updatedSetting);
  };

  const handleToggleSpecialStatus = (specialdayid, currentStatus) => {
    const updatedList = (branchSetting.specialDayCharges || []).map(s =>
      s.specialdayid === specialdayid ? { ...s, status: !currentStatus } : s
    );
    const updatedSetting = { ...branchSetting, specialDayCharges: updatedList };
    setBranchSetting(updatedSetting);
    persistBranchSetting(updatedSetting);
  };

  const handleOpenDeleteSpecial = (chg) => {
    setSpecialToDelete(chg);
    setIsDeleteSpecialModalOpen(true);
  };

  const handleConfirmDeleteSpecial = () => {
    if (!specialToDelete) return;
    const updatedList = (branchSetting.specialDayCharges || []).filter(s => s.specialdayid !== specialToDelete.specialdayid);
    const updatedSetting = { ...branchSetting, specialDayCharges: updatedList };
    setBranchSetting(updatedSetting);
    setIsDeleteSpecialModalOpen(false);
    setSpecialToDelete(null);
    persistBranchSetting(updatedSetting);
  };

  const switchesDisabled = loading;

  const generalSwitches = [
    { field: "pos", label: translations.branchsettingposkot },
    { field: "tablereservation", label: translations.tablereservation },
    { field: "assigntochef", label: translations.assigntochef },
    { field: "showbranchonuserside", label: translations.showbranchonuserside }
  ];

  if (loading) {
    return <LoadingSpinner type="form" fields={8} />;
  }

  const filteredTaxes = taxList.filter(tax => {
    return !tax.country || tax.country.toLowerCase() === "all" || !branchCountry || tax.country.toLowerCase() === branchCountry.toLowerCase();
  });

  const getTaxDisplayValue = (tax) => {
    if (!tax) return "";
    if (tax.taxtype === "percentage") {
      return `${tax.price}%`;
    }
    const formattedAmount = formatCurrencyFromDetails(tax.price, tax);
    const currencyCode = tax.currency ? `${tax.currency} ` : '';
    return `${currencyCode}${formattedAmount}`;
  };

  const taxOptions = filteredTaxes.map(tax => {
    const taxValue = getTaxDisplayValue(tax);
    const computationLabel = tax.taxcomputation ? ` (${translations[tax.taxcomputation] || tax.taxcomputation})` : '';
    return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
  });

  const selectedTaxesOption = (branchSetting.taxes || []).map(tax => {
    const fullTax = taxList.find(t => t.taxid === tax.taxid);
    if (fullTax) {
      const taxValue = getTaxDisplayValue(fullTax);
      const computationLabel = fullTax.taxcomputation ? ` (${translations[fullTax.taxcomputation] || fullTax.taxcomputation})` : '';
      return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
    }
    return { label: tax.taxname, value: tax.taxid };
  });

  return (
    <>
      {showWarning && (
        <WarningModal
          message={warningMessage}
          onClose={() => setShowWarning(false)}
        />
      )}
      {successMessage && (
        <AlertMessage
          message={successMessage}
          onClose={() => setSuccessMessage("")}
        />
      )}
      <div className="branchsettings-card">
        <div className="branchsettings-section">
          <div className="branchsettings-toolbar">
            <div className="branchsettings-toolbar-actions">
              {canEdit('branch') && isDirty && (
                <button
                  type="button"
                  className="btn btn-secondary cancelbtn"
                  onClick={handleCancelEdit}
                  disabled={saving}
                >
                  {translations.cancel}
                </button>
              )}
              {canEdit('branch') && (
                <button
                  type="button"
                  className="btn btn-primary update-settings-btn"
                  onClick={handleUpdateClick}
                  disabled={!isDirty || saving}
                >
                  {saving
                    ? translations.updating
                    : translations.update}
                </button>
              )}
            </div>
          </div>

          <div className="branchsettings-list">
            {generalSwitches.map(({ field, label }) => {
              const isTableResDisabled = field === "tablereservation" && !hasTableReservationAccess;
              return (
                <div key={field} className="setting-item compact">
                  <div className="setting-item-label-wrap">
                    <span className="setting-label">{label}</span>
                    {isTableResDisabled && (
                      <PremiumBadge title={translations.premiumfeature} />
                    )}
                  </div>
                  <CustomSwitch
                    checked={isTableResDisabled ? false : branchSetting[field]}
                    onChange={handleToggle(field)}
                    disabled={switchesDisabled || saving || isTableResDisabled || !canEdit('branch')}
                  />
                </div>
              );
            })}
          </div>

          {/* Table Reservation Slot & Floor Rules */}
          {hasTableReservationAccess && branchSetting.tablereservation && (
            <div className="setting-section-card">
              <h4>{translations.reservationslotrules }</h4>
              <div className="grid-2-col gap-12 margin-top-10">
                {RESERVATION_NUMERIC_FIELDS.map((field) => (
                  <div key={field.key} className="res-rule-field">
                    <label className="setting-label">
                      {translations[field.labelKey]}
                    </label>
                    <input
                      type="number"
                      min={field.min}
                      max={field.max}
                      className="res-rule-input"
                      value={branchSetting.reservationSettings?.[field.key] ?? field.defaultValue}
                      onChange={handleReservationNumberChange(field.key)}
                      onBlur={handleReservationNumberBlur(field)}
                      disabled={switchesDisabled || saving || !canEdit('branch')}
                    />
                  </div>
                ))}
                <div className="setting-item compact">
                  <span className="setting-label">
                    {translations.holdpendingslots }
                  </span>
                  <CustomSwitch
                    checked={branchSetting.reservationSettings?.holdPendingSlots ?? true}
                    onChange={(e) => setBranchSetting(prev => ({
                      ...prev,
                      reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), holdPendingSlots: e.target.checked }
                    }))}
                    disabled={switchesDisabled || saving || !canEdit('branch')}
                  />
                </div>
                <div className="setting-item compact">
                  <span className="setting-label">
                    {translations.allowcustomerfloorpick }
                  </span>
                  <CustomSwitch
                    checked={branchSetting.reservationSettings?.allowCustomerTablePick ?? true}
                    onChange={(e) => setBranchSetting(prev => ({
                      ...prev,
                      reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), allowCustomerTablePick: e.target.checked }
                    }))}
                    disabled={switchesDisabled || saving || !canEdit('branch')}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tax Configurations Section */}
          <div className="setting-section-card">
            <h4>{translations.taxesandconfigurations}</h4>
            <div className="flex-col-15">
              <div className="grid-2-col">
                <div>
                  <MultiDropdown
                    label={translations.branchwidetaxes}
                    options={taxOptions}
                    selectedValue={selectedTaxesOption}
                    onValueChange={handleTaxSelection}
                    labelKey="label"
                    valueKey="value"
                    placeholder={translations.selectbranchwidetaxes}
                  />
                </div>
                <div>
                  <Dropdown
                    label={translations.taxapplicationmode}
                    options={[
                      { label: translations.applyallbranchordertypeitem, value: "apply_all" },
                      { label: translations.customoverridehierarchy, value: "custom_override" }
                    ]}
                    selectedValue={branchSetting.taxApplicationMode}
                    onValueChange={(val) => setBranchSetting(prev => ({ ...prev, taxApplicationMode: val }))}
                    labelKey="label"
                    valueKey="value"
                  />
                </div>
              </div>
              <div className="setting-item compact margin-top-5">
                <span className="setting-label">
                  {translations.inclusivetaxincreasesprice}
                </span>
                <CustomSwitch
                  checked={branchSetting.inclusiveTaxIncreasesPrice || false}
                  onChange={(e) => setBranchSetting(prev => ({ ...prev, inclusiveTaxIncreasesPrice: e.target.checked }))}
                />
              </div>
              {branchSetting.taxApplicationMode === "custom_override" && (
                <div className="grid-2-col gap-12 margin-top-10">
                  <div className="setting-item compact">
                    <span className="setting-label">{translations.itemtaxoverridesbranchtax}</span>
                    <CustomSwitch checked={branchSetting.itemTaxOverridesBranch} onChange={(e) => setBranchSetting(prev => ({ ...prev, itemTaxOverridesBranch: e.target.checked }))} />
                  </div>
                  <div className="setting-item compact">
                    <span className="setting-label">{translations.itemtaxoverridesordertypetax}</span>
                    <CustomSwitch checked={branchSetting.itemTaxOverridesOrderType} onChange={(e) => setBranchSetting(prev => ({ ...prev, itemTaxOverridesOrderType: e.target.checked }))} />
                  </div>
                  <div className="setting-item compact">
                    <span className="setting-label">{translations.ordertypetaxoverridesbranchtax}</span>
                    <CustomSwitch checked={branchSetting.orderTypeTaxOverridesBranch} onChange={(e) => setBranchSetting(prev => ({ ...prev, orderTypeTaxOverridesBranch: e.target.checked }))} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Order Types Section */}
          <div className="setting-section-card">
            <h4>{translations.ordertypessettings}</h4>
            <div className="grid-2-col gap-18 align-start">
              {(branchSetting.ordertypes || []).map(ot => {
                const otSelectedTaxes = (ot.taxes || []).map(tax => {
                  const fullTax = taxList.find(t => t.taxid === tax.taxid);
                  if (fullTax) {
                    const taxValue = getTaxDisplayValue(fullTax);
                    const computationLabel = fullTax.taxcomputation ? ` (${translations[fullTax.taxcomputation] || fullTax.taxcomputation})` : '';
                    return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
                  }
                  return { label: tax.taxname, value: tax.taxid };
                });

                const labelText = translations.ordertypecustomtaxes?.replace("{orderType}", ot.ordertypename) || "";
                const placeholderText = translations.selectordertypespecifictaxes?.replace("{orderType}", ot.ordertypename) || "";

                return (
                  <div key={ot.ordertypename} className={`ordertype-item-card ${ot.isEnabled ? 'is-enabled' : ''}`}>
                    <div className={`ordertype-header ${ot.isEnabled ? 'is-enabled' : ''}`}>
                      <span className="setting-label">{ot.ordertypename}</span>
                      <CustomSwitch
                        checked={ot.isEnabled}
                        onChange={(e) => handleOrderTypeToggle(ot.ordertypeid, e.target.checked)}
                        disabled={switchesDisabled || saving || !canEdit('branch')}
                      />
                    </div>
                    {ot.isEnabled && (
                      <div className="ordertype-taxes">
                        <MultiDropdown
                          label={labelText}
                          options={taxOptions}
                          selectedValue={otSelectedTaxes}
                          onValueChange={(val) => handleOrderTypeTaxSelection(ot.ordertypeid, val)}
                          labelKey="label"
                          valueKey="value"
                          placeholder={placeholderText}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* After-Hours Ordering Settings Section */}
          <div className="setting-section-card">
            <div className={`section-header-flex ${branchSetting.afterHoursOrdering?.status ? '' : 'no-border'}`}>
              <div>
                <h4>{translations.afterhoursorderingsettings}</h4>
                <span className="section-desc">
                  {translations.afterhoursorderingdesc}
                </span>
              </div>
              <CustomSwitch
                checked={branchSetting.afterHoursOrdering?.status || false}
                onChange={(e) => handleAfterHoursStatusToggle(e.target.checked)}
                disabled={switchesDisabled || saving || !canEdit('branch')}
              />
            </div>

            {branchSetting.afterHoursOrdering?.status && (
              <div className="afterhours-body margin-top-15">
                <div className="afterhours-subgroup">
                  {(() => {
                    const enabledBranchTypes = (branchSetting.ordertypes || []).filter(ot => ot.isEnabled);
                    if (enabledBranchTypes.length === 0) {
                      return (
                        <div className="afterhours-empty-warning">
                          ⚠️ {translations.noenabledordertypesforafterhours}
                        </div>
                      );
                    }

                    const selectedTypes = branchSetting.afterHoursOrdering?.allowedOrderTypes || [];

                    return (
                      <div className="afterhours-ordertypes-grid">
                        {enabledBranchTypes.map(ot => {
                          const isSelected = selectedTypes.includes(ot.ordertypename);
                          return (
                            <div
                              key={ot.ordertypename}
                              className={`afterhours-type-card ${isSelected ? 'is-selected' : ''}`}
                              onClick={() => canEdit('branch') && !saving && handleAfterHoursTypeToggle(ot.ordertypename)}
                            >
                              <div className="afterhours-type-checkbox">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => { }}
                                  disabled={switchesDisabled || saving || !canEdit('branch')}
                                />
                              </div>
                              <div className="afterhours-type-info">
                                <span className="type-name">{ot.ordertypename}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

              </div>
            )}
          </div>

          {/* Round Off Settings Section */}
          <div className="setting-section-card">
            <div className={`section-header-flex ${branchSetting.roundoff ? '' : 'no-border'}`}>
              <div>
                <h4>{translations.roundoffsettings}</h4>
                <span className="section-desc">{translations.roundoffdescription}</span>
              </div>
              <CustomSwitch checked={branchSetting.roundoff} onChange={(e) => setBranchSetting(prev => ({ ...prev, roundoff: e.target.checked }))} disabled={switchesDisabled || saving} />
            </div>

            {branchSetting.roundoff && (
              <div className="grid-2-col gap-18 align-center margin-top-12">
                <div>
                  <Dropdown
                    label={translations.roundofftype}
                    options={[
                      { label: translations.roundoffroundup, value: "round_up" },
                      { label: translations.roundoffrounddown, value: "round_down" },
                      { label: translations.roundoffnearestinteger, value: "nearest_integer" },
                      { label: translations.roundoffnearest05, value: "nearest_05" },
                      { label: translations.roundoffnearest10, value: "nearest_10" },
                    ]}
                    selectedValue={branchSetting.roundoffType || "round_up"}
                    onValueChange={(val) => setBranchSetting(prev => ({ ...prev, roundoffType: val }))}
                    labelKey="label"
                    valueKey="value"
                    showSearch={false}
                  />
                </div>
                <div className="roundoff-example-box">
                  <span className="example-title">
                    💡 {translations.roundoffexample}
                  </span>
                  <div className="example-tags">
                    {getOptionWiseExamples(branchSetting.roundoffType || "round_up").map((item, idx) => (
                      <span key={idx} className="example-badge">
                        {formatCurrencyFromDetails(item.raw, branchCurrency)} &rarr; {formatCurrencyFromDetails(item.rounded, branchCurrency)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 1: Regular Additional Charges (Day-wise) */}
          <div className="setting-section-card">
            <div className="section-header-flex">
              <div>
                <h4>{translations.additionalcharges}</h4>
                <span className="section-desc">{translations.additionalchargesdescription}</span>
              </div>
              <button
                type="button"
                className="btn btn-primary section-action-btn"
                onClick={handleOpenAddCharge}
              >
                <AddIcon fontSize="small" />
                {translations.addadditionalcharge}
              </button>
            </div>

            {(branchSetting.additionalCharges || []).length === 0 ? (
              <div className="empty-message">
                {translations.noadditionalcharges}
              </div>
            ) : (
              <div className="charge-cards-grid">
                {(branchSetting.additionalCharges || []).map((chg) => {
                  const isAllDays = (chg.applicableDays || []).length === ALL_DAYS.length;
                  const daysDisplay = isAllDays
                    ? translations.allweekdays
                    : (chg.applicableDays || []).map(d => DAY_SHORT[d] || d).join(", ");

                  return (
                    <div
                      key={chg.chargeid}
                      className={`charge-card ${chg.status ? 'is-active' : ''}`}
                    >
                      <div className="charge-card-top">
                        <div>
                          <span className="charge-name">
                            {chg.chargename}
                          </span>
                          <span className="charge-value">
                            {chg.chargetype === "percentage" ? `${chg.chargevalue}%` : formatCurrencyFromDetails(chg.chargevalue, branchCurrency)}
                          </span>
                        </div>
                        <div className="charge-actions">
                          <CustomSwitch
                            checked={chg.status}
                            onChange={() => handleToggleChargeStatus(chg.chargeid, chg.status)}
                          />
                          <Tooltip title={translations.editadditionalcharge} arrow>
                            <IconButton size="small" color="primary" onClick={() => handleOpenEditCharge(chg)}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={translations.deleteadditionalcharge} arrow>
                            <IconButton size="small" color="error" onClick={() => handleOpenDeleteCharge(chg)}>
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </div>
                      </div>

                      <div className="charge-tags">
                        <span className={`timing-tag ${chg.applicationtiming === 'before_tax' ? 'before-tax' : 'after-tax'}`}>
                          {chg.applicationtiming === "before_tax" ? translations.beforetax : translations.aftertax}
                        </span>
                        <span className="days-tag">
                          📅 {daysDisplay}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Special Days & Holiday Charges */}
          <div className="setting-section-card">
            <div className="section-header-flex">
              <div>
                <h4>
                  <EventIcon fontSize="small" />
                  {translations.specialdaycharges}
                </h4>
                <span className="section-desc">{translations.specialdaychargesdescription}</span>
              </div>
              <button
                type="button"
                className="btn btn-primary section-action-btn"
                onClick={handleOpenAddSpecial}
              >
                <AddIcon fontSize="small" />
                {translations.addspecialdaycharge}
              </button>
            </div>

            {(branchSetting.specialDayCharges || []).length === 0 ? (
              <div className="empty-message">
                {translations.nospecialdaycharges}
              </div>
            ) : (
              <div className="charge-cards-grid">
                {(branchSetting.specialDayCharges || []).map((chg) => {
                  const dateText = chg.startDate === chg.endDate || !chg.endDate
                    ? chg.startDate
                    : `${chg.startDate} to ${chg.endDate}`;

                  return (
                    <div
                      key={chg.specialdayid}
                      className={`charge-card ${chg.status ? 'is-active' : ''}`}
                    >
                      <div className="charge-card-top">
                        <div>
                          <span className="charge-name">
                            🎉 {chg.eventname}
                          </span>
                          <span className="charge-value special-value">
                            {chg.chargetype === "percentage" ? `${chg.chargevalue}%` : formatCurrencyFromDetails(chg.chargevalue, branchCurrency)}
                          </span>
                        </div>
                        <div className="charge-actions">
                          <CustomSwitch
                            checked={chg.status}
                            onChange={() => handleToggleSpecialStatus(chg.specialdayid, chg.status)}
                          />
                          <Tooltip title={translations.editspecialdaycharge} arrow>
                            <IconButton size="small" color="primary" onClick={() => handleOpenEditSpecial(chg)}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={translations.deletespecialdaycharge} arrow>
                            <IconButton size="small" color="error" onClick={() => handleOpenDeleteSpecial(chg)}>
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </div>
                      </div>

                      <div className="charge-tags">
                        <span className={`timing-tag ${chg.applicationtiming === 'before_tax' ? 'before-tax' : 'after-tax'}`}>
                          {chg.applicationtiming === "before_tax" ? translations.beforetax : translations.aftertax}
                        </span>
                        <span className="date-tag">
                          📅 {dateText}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div >

      {/* Add / Edit Regular Charge Modal Dialog */}
      {isChargeModalOpen && (
        <Dialog className="branch-charge-modal" open={isChargeModalOpen} onClose={() => setIsChargeModalOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>
            <span className="dialog-title-text">
              {chargeForm.isEdit
                ? translations.editadditionalcharge
                : translations.addadditionalcharge}
            </span>
            <IconButton size="small" onClick={() => setIsChargeModalOpen(false)}>
              <CloseIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <div className="form-row">
              <div className="form-group w-100">
                <label htmlFor="chargename">
                  {translations.chargename} <span className="required-asterisk">*</span>
                </label>
                <input
                  type="text"
                  id="chargename"
                  name="chargename"
                  autoComplete="off"
                  className="form-control"
                  placeholder={translations.servicechargeexample}
                  value={chargeForm.chargename}
                  onChange={(e) => setChargeForm(prev => ({ ...prev, chargename: e.target.value }))}
                  onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group w-100">
                <div className="days-header">
                  <label>
                    {translations.applicabledays} <span className="required-asterisk">*</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={handleToggleAllDays}
                  >
                    {(chargeForm.applicableDays || []).length === ALL_DAYS.length ? "Deselect All" : "Select All"}
                  </button>
                </div>
                <div className="days-buttons">
                  {ALL_DAYS.map(day => {
                    const isSelected = (chargeForm.applicableDays || []).includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleChargeDay(day)}
                        className={`day-btn ${isSelected ? 'is-selected' : ''}`}
                      >
                        {DAY_SHORT[day]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group w-50">
                <Dropdown
                  label={<>{translations.chargetype} <span className="required-asterisk">*</span></>}
                  options={[
                    { label: translations.percentage, value: "percentage" },
                    { label: translations.fixed, value: "fixed" }
                  ]}
                  selectedValue={chargeForm.chargetype}
                  onValueChange={(val) => setChargeForm(prev => ({ ...prev, chargetype: val }))}
                  labelKey="label"
                  valueKey="value"
                  showSearch={false}
                />
              </div>

              <div className="form-group w-50">
                <label htmlFor="chargevalue">
                  {translations.chargeprice} <span className="required-asterisk">*</span>
                </label>
                <input
                  type="number"
                  id="chargevalue"
                  name="chargevalue"
                  step="0.01"
                  min="0"
                  autoComplete="off"
                  className="form-control"
                  placeholder="0.00"
                  value={chargeForm.chargevalue}
                  onChange={(e) => setChargeForm(prev => ({ ...prev, chargevalue: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group w-50">
                <Dropdown
                  label={<>{translations.applicationtiming} <span className="required-asterisk">*</span></>}
                  options={[
                    { label: translations.beforetax, value: "before_tax" },
                    { label: translations.aftertax, value: "after_tax" }
                  ]}
                  selectedValue={chargeForm.applicationtiming}
                  onValueChange={(val) => setChargeForm(prev => ({ ...prev, applicationtiming: val }))}
                  labelKey="label"
                  valueKey="value"
                  showSearch={false}
                />
              </div>

              <div className="form-group w-50 flex-column">
                <label>{translations.status}</label>
                <div className="switch-container">
                  <CustomSwitch
                    checked={chargeForm.status}
                    onChange={(e) => setChargeForm(prev => ({ ...prev, status: e.target.checked }))}
                  />
                </div>
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <div>
              {chargeForm.isEdit && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setIsChargeModalOpen(false);
                    handleOpenDeleteCharge(chargeForm);
                  }}
                >
                  {translations.delete}
                </button>
              )}
            </div>
            <div>
              <button
                type="button"
                className="btn btn-secondary btn-cancel"
                onClick={() => setIsChargeModalOpen(false)}
              >
                {translations.cancel}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveCharge}
              >
                {translations.save}
              </button>
            </div>
          </DialogActions>
        </Dialog>
      )
      }

      {/* Delete Regular Charge Confirmation Modal */}
      {
        isDeleteChargeModalOpen && chargeToDelete && (
          <DeleteModal
            open={isDeleteChargeModalOpen}
            onClose={() => setIsDeleteChargeModalOpen(false)}
            onDelete={handleConfirmDeleteCharge}
            name={chargeToDelete.chargename}
            message="additional charge"
            headingname={translations.deleteadditionalcharge}
            isLoading={saving}
          />
        )
      }

      {/* Add / Edit Special Day / Holiday Charge Modal Dialog */}
      {
        isSpecialModalOpen && (
          <Dialog className="branch-charge-modal" open={isSpecialModalOpen} onClose={() => setIsSpecialModalOpen(false)} maxWidth="sm" fullWidth>
            <DialogTitle>
              <span className="dialog-title-text">
                {specialForm.isEdit
                  ? translations.editspecialdaycharge
                  : translations.addspecialdaycharge}
              </span>
              <IconButton size="small" onClick={() => setIsSpecialModalOpen(false)}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent>
              <div className="form-row">
                <div className="form-group w-100">
                  <label htmlFor="eventname">
                    {translations.eventname} <span className="required-asterisk">*</span>
                  </label>
                  <input
                    type="text"
                    id="eventname"
                    name="eventname"
                    autoComplete="off"
                    className="form-control"
                    placeholder={translations.eventnameexample}
                    value={specialForm.eventname}
                    onChange={(e) => setSpecialForm(prev => ({ ...prev, eventname: e.target.value }))}
                    onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group w-50">
                  <label htmlFor="startDate">
                    {translations.startdate} <span className="required-asterisk">*</span>
                  </label>
                  <input
                    type="date"
                    id="startDate"
                    name="startDate"
                    className="form-control"
                    value={specialForm.startDate}
                    onChange={(e) => setSpecialForm(prev => ({ ...prev, startDate: e.target.value, endDate: prev.endDate || e.target.value }))}
                    onClick={(e) => {
                      if (typeof e.target.showPicker === "function") {
                        try {
                          e.target.showPicker();
                        } catch {
                          // Ignore picker error
                        }
                      }
                    }}
                  />
                </div>

                <div className="form-group w-50">
                  <label htmlFor="endDate">
                    {translations.enddate}
                  </label>
                  <input
                    type="date"
                    id="endDate"
                    name="endDate"
                    className="form-control"
                    value={specialForm.endDate}
                    onChange={(e) => setSpecialForm(prev => ({ ...prev, endDate: e.target.value }))}
                    onClick={(e) => {
                      if (typeof e.target.showPicker === "function") {
                        try {
                          e.target.showPicker();
                        } catch {
                          // Ignore picker error
                        }
                      }
                    }}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group w-50">
                  <Dropdown
                    label={<>{translations.chargetype} <span className="required-asterisk">*</span></>}
                    options={[
                      { label: translations.percentage, value: "percentage" },
                      { label: translations.fixed, value: "fixed" }
                    ]}
                    selectedValue={specialForm.chargetype}
                    onValueChange={(val) => setSpecialForm(prev => ({ ...prev, chargetype: val }))}
                    labelKey="label"
                    valueKey="value"
                    showSearch={false}
                  />
                </div>

                <div className="form-group w-50">
                  <label htmlFor="specialchargevalue">
                    {translations.chargeprice} <span className="required-asterisk">*</span>
                  </label>
                  <input
                    type="number"
                    id="specialchargevalue"
                    name="specialchargevalue"
                    step="0.01"
                    min="0"
                    autoComplete="off"
                    className="form-control"
                    placeholder="0.00"
                    value={specialForm.chargevalue}
                    onChange={(e) => setSpecialForm(prev => ({ ...prev, chargevalue: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group w-50">
                  <Dropdown
                    label={<>{translations.applicationtiming} <span className="required-asterisk">*</span></>}
                    options={[
                      { label: translations.beforetax, value: "before_tax" },
                      { label: translations.aftertax, value: "after_tax" }
                    ]}
                    selectedValue={specialForm.applicationtiming}
                    onValueChange={(val) => setSpecialForm(prev => ({ ...prev, applicationtiming: val }))}
                    labelKey="label"
                    valueKey="value"
                    showSearch={false}
                  />
                </div>

                <div className="form-group w-50 flex-column">
                  <label>{translations.status}</label>
                  <div className="switch-container">
                    <CustomSwitch
                      checked={specialForm.status}
                      onChange={(e) => setSpecialForm(prev => ({ ...prev, status: e.target.checked }))}
                    />
                  </div>
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              <div>
                {specialForm.isEdit && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      setIsSpecialModalOpen(false);
                      handleOpenDeleteSpecial(specialForm);
                    }}
                  >
                    {translations.delete}
                  </button>
                )}
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-secondary btn-cancel"
                  onClick={() => setIsSpecialModalOpen(false)}
                >
                  {translations.cancel}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveSpecial}
                >
                  {translations.save}
                </button>
              </div>
            </DialogActions>
          </Dialog>
        )
      }

      {/* Delete Special Day Charge Confirmation Modal */}
      {
        isDeleteSpecialModalOpen && specialToDelete && (
          <DeleteModal
            open={isDeleteSpecialModalOpen}
            onClose={() => setIsDeleteSpecialModalOpen(false)}
            onDelete={handleConfirmDeleteSpecial}
            name={specialToDelete.eventname}
            message="special day charge"
            headingname={translations.deletespecialdaycharge}
            isLoading={saving}
          />
        )
      }
    </>
  );
};

export default BranchSettingsTab;