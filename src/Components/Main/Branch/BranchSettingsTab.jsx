import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import useSubscriptionModules from "../../../Hooks/useSubscriptionModules";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import LoadingSpinner from "../../../Pages/Custom/LoadingSpinner";
import WarningModal from "../../../Pages/Custom/WarningModal";
import AlertMessage from "../../../Pages/Custom/AlertMessage";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { normalizeScaleBarcodeConfig } from "../../../utils/scaleBarcodeParser";
import { toDatePickerFormat } from "../../../utils/staffDateTimeFormat";
import usePermissions from "../../../Hooks/usePermissions";
import "../../../Scss/Main/Branch/branchsettingstab.scss";
import {
  ALL_DAYS,
  DEFAULT_RESERVATION_SETTINGS,
  DEFAULT_LABOR_SETTINGS,
  normalizeReservationSettings,
  serializeLaborSettings,
  normalizeBranchSetting,
  responseHasBranchSettingDoc,
  createEmptyBranchSetting,
  getTaxDisplayValue,
} from "./settings/branchSettingsUtils";
import BranchGeneralSettingsPanel from "./settings/BranchGeneralSettingsPanel";
import BranchReservationSettingsPanel from "./settings/BranchReservationSettingsPanel";
import BranchLaborSettingsPanel from "./settings/BranchLaborSettingsPanel";
import BranchTaxChargesPanel from "./settings/BranchTaxChargesPanel";
import BranchChargeModals from "./settings/BranchChargeModals";

const BranchSettingsTab = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { logoutUser, ownerId, token } = useAuth();
  const { branches } = useBranchFiscal();
  const { translations } = useLanguage();
  const branchDateFormat = (branches || []).find((b) => String(b.branchid) === String(id))?.dateFormat || "DD/MM/YYYY";
  const pickerDateFormat = toDatePickerFormat(branchDateFormat);
  const { canEdit } = usePermissions();
  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState("general");
  const [taxList, setTaxList] = useState([]);
  const [areaList, setAreaList] = useState([]);

  const [branchSetting, setBranchSetting] = useState(createEmptyBranchSetting);
  const [savedBranchSetting, setSavedBranchSetting] = useState(createEmptyBranchSetting);
  const [warningMessage, setWarningMessage] = useState("");
  const [showWarning, setShowWarning] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [branchCountry, setBranchCountry] = useState("");
  const [branchCurrency, setBranchCurrency] = useState(null);
  const [scaleTestBarcode, setScaleTestBarcode] = useState("");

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
    [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations],
  );

  const { hasTableReservationAccess, hasHrmsAccess } = useSubscriptionModules();

  useEffect(() => {
    fetchBranchSetting();
  }, [fetchBranchSetting]);

  const persistBranchSetting = useCallback(async (overrideSetting = null) => {
    if (!CheckToken(token, logoutUser, navigate)) return false;

    const currentData = overrideSetting || branchSetting;

    if (currentData.afterHoursOrdering?.status && (!currentData.afterHoursOrdering?.allowedOrderTypes || currentData.afterHoursOrdering.allowedOrderTypes.length === 0)) {
      setActiveSettingsTab("general");
      setWarningMessage(translations.atleastoneafterhoursordertype);
      setShowWarning(true);
      return false;
    }

    const resRules = normalizeReservationSettings(currentData.reservationSettings);
    if (hasTableReservationAccess && currentData.tablereservation && resRules.requireDeposit) {
      if (!Number.isFinite(Number(resRules.depositAmount)) || Number(resRules.depositAmount) <= 0) {
        setActiveSettingsTab("reservations");
        setWarningMessage(translations.depositamountrequired);
        setShowWarning(true);
        return false;
      }
      if (Number(resRules.partialRefundHoursBefore) > Number(resRules.freeCancellationHoursBefore)) {
        setActiveSettingsTab("reservations");
        setWarningMessage(translations.partialexceedsfreecutoff);
        setShowWarning(true);
        return false;
      }
      if (resRules.depositTrigger === "peak_hours") {
        if (!Array.isArray(resRules.peakDays) || resRules.peakDays.length === 0) {
          setActiveSettingsTab("reservations");
          setWarningMessage(translations.selectatleastonepeakday);
          setShowWarning(true);
          return false;
        }
        if (resRules.peakStartTime === resRules.peakEndTime) {
          setActiveSettingsTab("reservations");
          setWarningMessage(translations.peakwindowinvalid);
          setShowWarning(true);
          return false;
        }
      }
      if (resRules.depositTrigger === "vip_areas" && (!Array.isArray(resRules.vipAreaIds) || resRules.vipAreaIds.length === 0)) {
        setActiveSettingsTab("reservations");
        setWarningMessage(translations.selectatleastoneviparea);
        setShowWarning(true);
        return false;
      }
    }

    const laborPayload = serializeLaborSettings(currentData.laborSettings);
    if (
      hasHrmsAccess &&
      laborPayload.enableGpsGeofence &&
      (laborPayload.branchLat === null ||
        laborPayload.branchLng === null ||
        laborPayload.branchLat < -90 ||
        laborPayload.branchLat > 90 ||
        laborPayload.branchLng < -180 ||
        laborPayload.branchLng > 180)
    ) {
      setActiveSettingsTab("labor");
      setWarningMessage(translations.geofencecoordsrequired);
      setShowWarning(true);
      return false;
    }

    setSaving(true);
    setSuccessMessage("");
    try {
      const finalOrderTypes = (currentData.ordertypes || []).map((ot) => {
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
            scaleBarcodeConfig: normalizeScaleBarcodeConfig(currentData.scaleBarcodeConfig),
            ...(hasHrmsAccess ? { laborSettings: laborPayload } : {}),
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
                : [],
            },
            additionalCharges: currentData.additionalCharges || [],
            specialDayCharges: currentData.specialDayCharges || [],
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
        errorMessages[data.message] || data.message || translations.servererror,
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
    hasHrmsAccess,
    hasTableReservationAccess,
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

  const fetchAreas = useCallback(async () => {
    if (!hasTableReservationAccess || !ownerId || !token) return;
    try {
      const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/GetArea/${ownerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
      });
      const result = await response.json();
      if (HandleUnauthorized(result, logoutUser, navigate)) return;
      if (response.ok) {
        const list = Array.isArray(result) ? result : (Array.isArray(result?.data) ? result.data : []);
        setAreaList(list);
      }
    } catch (err) {
      console.log("Error fetching dining areas:", err);
    }
  }, [adminPanelBackendPath, ownerId, token, hasTableReservationAccess, logoutUser, navigate]);

  useEffect(() => {
    fetchAreas();
  }, [fetchAreas]);

  const isDirty = JSON.stringify(branchSetting) !== JSON.stringify(savedBranchSetting);
  const switchesDisabled = loading;

  const handleCancelEdit = () => setBranchSetting(savedBranchSetting);
  const handleUpdateClick = async () => persistBranchSetting();

  const handleToggle = (field) => (_, checked) => {
    if (saving) return;
    if (field === "tablereservation" && !hasTableReservationAccess) return;
    setBranchSetting((prev) => ({ ...prev, [field]: checked }));
  };

  const handleNestedNumberChange = (groupKey, defaults, fieldKey) => (e) => {
    const raw = e.target.value;
    if (raw === "") {
      setBranchSetting((prev) => ({
        ...prev,
        [groupKey]: { ...(prev[groupKey] || defaults), [fieldKey]: "" },
      }));
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    setBranchSetting((prev) => ({
      ...prev,
      [groupKey]: { ...(prev[groupKey] || defaults), [fieldKey]: Math.max(0, Math.floor(parsed)) },
    }));
  };

  const handleNestedNumberBlur = (groupKey, defaults, field) => () => {
    setBranchSetting((prev) => {
      const group = prev[groupKey] || defaults;
      const raw = group[field.key];
      const parsed = raw === "" || raw === null || raw === undefined ? NaN : Number(raw);
      const clamped = Number.isFinite(parsed)
        ? Math.min(field.max, Math.max(field.min, Math.round(parsed)))
        : field.defaultValue;
      if (clamped === raw) return prev;
      return { ...prev, [groupKey]: { ...group, [field.key]: clamped } };
    });
  };

  const handleReservationNumberChange = (fieldKey) =>
    handleNestedNumberChange("reservationSettings", DEFAULT_RESERVATION_SETTINGS, fieldKey);
  const handleReservationNumberBlur = (field) =>
    handleNestedNumberBlur("reservationSettings", DEFAULT_RESERVATION_SETTINGS, field);

  const handleDepositAmountChange = (e) => {
    const raw = e.target.value;
    if (raw === "") {
      setBranchSetting((prev) => ({
        ...prev,
        reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), depositAmount: "" },
      }));
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setBranchSetting((prev) => ({
      ...prev,
      reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), depositAmount: raw },
    }));
  };

  const handleDepositAmountBlur = () => {
    setBranchSetting((prev) => {
      const rs = prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS;
      const parsed = rs.depositAmount === "" || rs.depositAmount === null || rs.depositAmount === undefined ? 0 : Number(rs.depositAmount);
      const rounded = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0;
      if (rounded === rs.depositAmount) return prev;
      return { ...prev, reservationSettings: { ...rs, depositAmount: rounded } };
    });
  };

  const handleTogglePeakDay = (dayCode) => {
    if (switchesDisabled || saving || !canEdit("branch")) return;
    setBranchSetting((prev) => {
      const rs = prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS;
      const current = Array.isArray(rs.peakDays) ? rs.peakDays : [];
      const next = current.includes(dayCode) ? current.filter((d) => d !== dayCode) : [...current, dayCode];
      return { ...prev, reservationSettings: { ...rs, peakDays: next } };
    });
  };

  const handleVipAreaSelection = (selectedOptions) => {
    if (switchesDisabled || saving || !canEdit("branch")) return;
    const ids = (selectedOptions || [])
      .map((opt) => Number(opt.value))
      .filter((idVal) => Number.isFinite(idVal) && idVal > 0);
    setBranchSetting((prev) => ({
      ...prev,
      reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), vipAreaIds: ids },
    }));
  };

  const handleLaborNumberChange = (fieldKey) =>
    handleNestedNumberChange("laborSettings", DEFAULT_LABOR_SETTINGS, fieldKey);
  const handleLaborNumberBlur = (field) =>
    handleNestedNumberBlur("laborSettings", DEFAULT_LABOR_SETTINGS, field);

  const handleFillCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setWarningMessage(translations.geolocationunsupported);
      setShowWarning(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 1000000) / 1000000;
        const lng = Math.round(pos.coords.longitude * 1000000) / 1000000;
        setBranchSetting((prev) => ({
          ...prev,
          laborSettings: {
            ...(prev.laborSettings || DEFAULT_LABOR_SETTINGS),
            branchLat: String(lat),
            branchLng: String(lng),
          },
        }));
      },
      () => {
        setWarningMessage(translations.geolocationfailed);
        setShowWarning(true);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleTaxSelection = (value) => {
    setBranchSetting((prev) => ({
      ...prev,
      taxes: value?.map((tax) => {
        const originalTax = taxList.find((t) => t.taxid === tax.value);
        return {
          taxid: tax.value,
          taxname: originalTax ? originalTax.taxname : tax.label.split(" (")[0],
        };
      }) || [],
    }));
  };

  const handleOrderTypeToggle = (ordertypeid, isEnabled) => {
    setBranchSetting((prev) => ({
      ...prev,
      ordertypes: prev.ordertypes.map((ot) =>
        ot.ordertypeid === ordertypeid ? { ...ot, isEnabled } : ot,
      ),
    }));
  };

  const handleOrderTypeTaxSelection = (ordertypeid, value) => {
    setBranchSetting((prev) => ({
      ...prev,
      ordertypes: prev.ordertypes.map((ot) =>
        ot.ordertypeid === ordertypeid
          ? {
            ...ot,
            taxes: value?.map((tax) => {
              const originalTax = taxList.find((t) => t.taxid === tax.value);
              return {
                taxid: tax.value,
                taxname: originalTax ? originalTax.taxname : tax.label.split(" (")[0],
              };
            }) || [],
          }
          : ot,
      ),
    }));
  };

  const handleAfterHoursStatusToggle = (checked) => {
    setBranchSetting((prev) => {
      let allowed = prev.afterHoursOrdering?.allowedOrderTypes || [];
      if (checked && allowed.length === 0) {
        allowed = (prev.ordertypes || []).filter((ot) => ot.isEnabled).map((ot) => ot.ordertypename);
      }
      return {
        ...prev,
        afterHoursOrdering: {
          ...(prev.afterHoursOrdering || {}),
          status: checked,
          allowedOrderTypes: allowed,
        },
      };
    });
  };

  const handleAfterHoursTypeToggle = (typeName) => {
    setBranchSetting((prev) => {
      const currentAllowed = prev.afterHoursOrdering?.allowedOrderTypes || [];
      const isSelected = currentAllowed.includes(typeName);
      const nextAllowed = isSelected
        ? currentAllowed.filter((t) => t !== typeName)
        : [...currentAllowed, typeName];
      return {
        ...prev,
        afterHoursOrdering: {
          ...(prev.afterHoursOrdering || {}),
          allowedOrderTypes: nextAllowed,
        },
      };
    });
  };

  // --- Regular Additional Charges Handlers ---
  const handleOpenAddCharge = () => {
    const existingIds = (branchSetting.additionalCharges || []).map((c) => Number(c.chargeid) || 0);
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

    const newCharge = { ...chargeForm, chargename: chargeForm.chargename.trim(), chargevalue: parsedVal };
    const existingIdx = (branchSetting.additionalCharges || []).findIndex((c) => c.chargeid === newCharge.chargeid);
    const updatedList = existingIdx >= 0
      ? branchSetting.additionalCharges.map((c, idx) => (idx === existingIdx ? newCharge : c))
      : [...(branchSetting.additionalCharges || []), newCharge];
    const updatedSetting = { ...branchSetting, additionalCharges: updatedList };

    setBranchSetting(updatedSetting);
    setIsChargeModalOpen(false);
    persistBranchSetting(updatedSetting);
  };

  const handleToggleChargeDay = (day) => {
    setChargeForm((prev) => {
      const current = prev.applicableDays || [];
      return {
        ...prev,
        applicableDays: current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
      };
    });
  };

  const handleToggleAllDays = () => {
    setChargeForm((prev) => {
      const current = prev.applicableDays || [];
      return {
        ...prev,
        applicableDays: current.length === ALL_DAYS.length ? [] : [...ALL_DAYS],
      };
    });
  };

  const handleToggleChargeStatus = (chargeid, currentStatus) => {
    const updatedList = (branchSetting.additionalCharges || []).map((c) =>
      c.chargeid === chargeid ? { ...c, status: !currentStatus } : c,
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
    const updatedList = (branchSetting.additionalCharges || []).filter((c) => c.chargeid !== chargeToDelete.chargeid);
    const updatedSetting = { ...branchSetting, additionalCharges: updatedList };
    setBranchSetting(updatedSetting);
    setIsDeleteChargeModalOpen(false);
    setChargeToDelete(null);
    persistBranchSetting(updatedSetting);
  };

  // --- Special Days & Holiday Charges Handlers ---
  const handleOpenAddSpecial = () => {
    const existingIds = (branchSetting.specialDayCharges || []).map((s) => Number(s.specialdayid) || 0);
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
    const existingIdx = (branchSetting.specialDayCharges || []).findIndex((s) => s.specialdayid === newSpecial.specialdayid);
    const updatedList = existingIdx >= 0
      ? branchSetting.specialDayCharges.map((s, idx) => (idx === existingIdx ? newSpecial : s))
      : [...(branchSetting.specialDayCharges || []), newSpecial];
    const updatedSetting = { ...branchSetting, specialDayCharges: updatedList };

    setBranchSetting(updatedSetting);
    setIsSpecialModalOpen(false);
    persistBranchSetting(updatedSetting);
  };

  const handleToggleSpecialStatus = (specialdayid, currentStatus) => {
    const updatedList = (branchSetting.specialDayCharges || []).map((s) =>
      s.specialdayid === specialdayid ? { ...s, status: !currentStatus } : s,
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
    const updatedList = (branchSetting.specialDayCharges || []).filter((s) => s.specialdayid !== specialToDelete.specialdayid);
    const updatedSetting = { ...branchSetting, specialDayCharges: updatedList };
    setBranchSetting(updatedSetting);
    setIsDeleteSpecialModalOpen(false);
    setSpecialToDelete(null);
    persistBranchSetting(updatedSetting);
  };

  if (loading) {
    return <LoadingSpinner type="form" fields={8} />;
  }

  const generalSwitches = [
    { field: "pos", label: translations.branchsettingposkot },
    { field: "tablereservation", label: translations.tablereservation },
    { field: "assigntochef", label: translations.assigntochef },
    { field: "showbranchonuserside", label: translations.showbranchonuserside },
  ];

  const filteredTaxes = taxList.filter((tax) =>
    !tax.country || tax.country.toLowerCase() === "all" || !branchCountry || tax.country.toLowerCase() === branchCountry.toLowerCase(),
  );

  const taxOptions = filteredTaxes.map((tax) => {
    const taxValue = getTaxDisplayValue(tax);
    const computationLabel = tax.taxcomputation ? ` (${translations[tax.taxcomputation] || tax.taxcomputation})` : "";
    return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
  });

  const selectedTaxesOption = (branchSetting.taxes || []).map((tax) => {
    const fullTax = taxList.find((t) => t.taxid === tax.taxid);
    if (fullTax) {
      const taxValue = getTaxDisplayValue(fullTax);
      const computationLabel = fullTax.taxcomputation ? ` (${translations[fullTax.taxcomputation] || fullTax.taxcomputation})` : "";
      return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
    }
    return { label: tax.taxname, value: tax.taxid };
  });

  const settingsSubTabs = [
    { key: "general", label: translations.settingstabgeneral },
    ...(hasTableReservationAccess
      ? [{ key: "reservations", label: translations.settingstabreservations }]
      : []),
    { key: "taxes", label: translations.settingstabtaxes },
    ...(hasHrmsAccess
      ? [{ key: "labor", label: translations.settingstablabor }]
      : []),
  ];

  const effectiveSettingsTab = settingsSubTabs.some((t) => t.key === activeSettingsTab)
    ? activeSettingsTab
    : "general";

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
            <div className="branchsettings-subtabs" role="tablist">
              {settingsSubTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={effectiveSettingsTab === tab.key}
                  className={`subtab-pill-btn ${effectiveSettingsTab === tab.key ? "is-active" : ""}`}
                  onClick={() => setActiveSettingsTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="branchsettings-toolbar-actions">
              {canEdit("branch") && isDirty && (
                <button
                  type="button"
                  className="btn btn-secondary cancelbtn"
                  onClick={handleCancelEdit}
                  disabled={saving}
                >
                  {translations.cancel}
                </button>
              )}
              {canEdit("branch") && (
                <button
                  type="button"
                  className="btn btn-primary update-settings-btn"
                  onClick={handleUpdateClick}
                  disabled={!isDirty || saving}
                >
                  {saving ? translations.updating : translations.update}
                </button>
              )}
            </div>
          </div>

          {effectiveSettingsTab === "general" && (
            <BranchGeneralSettingsPanel
              translations={translations}
              branchSetting={branchSetting}
              setBranchSetting={setBranchSetting}
              generalSwitches={generalSwitches}
              hasTableReservationAccess={hasTableReservationAccess}
              switchesDisabled={switchesDisabled}
              saving={saving}
              canEdit={canEdit}
              handleToggle={handleToggle}
              taxList={taxList}
              taxOptions={taxOptions}
              handleOrderTypeToggle={handleOrderTypeToggle}
              handleOrderTypeTaxSelection={handleOrderTypeTaxSelection}
              handleAfterHoursStatusToggle={handleAfterHoursStatusToggle}
              handleAfterHoursTypeToggle={handleAfterHoursTypeToggle}
              scaleTestBarcode={scaleTestBarcode}
              setScaleTestBarcode={setScaleTestBarcode}
              branchCurrency={branchCurrency}
            />
          )}

          {effectiveSettingsTab === "reservations" && hasTableReservationAccess && (
            <BranchReservationSettingsPanel
              translations={translations}
              branchSetting={branchSetting}
              setBranchSetting={setBranchSetting}
              branchCurrency={branchCurrency}
              areaList={areaList}
              switchesDisabled={switchesDisabled}
              saving={saving}
              canEdit={canEdit}
              handleToggle={handleToggle}
              handleReservationNumberChange={handleReservationNumberChange}
              handleReservationNumberBlur={handleReservationNumberBlur}
              handleDepositAmountChange={handleDepositAmountChange}
              handleDepositAmountBlur={handleDepositAmountBlur}
              handleTogglePeakDay={handleTogglePeakDay}
              handleVipAreaSelection={handleVipAreaSelection}
            />
          )}

          {effectiveSettingsTab === "labor" && hasHrmsAccess && (
            <BranchLaborSettingsPanel
              translations={translations}
              branchSetting={branchSetting}
              setBranchSetting={setBranchSetting}
              switchesDisabled={switchesDisabled}
              saving={saving}
              canEdit={canEdit}
              handleLaborNumberChange={handleLaborNumberChange}
              handleLaborNumberBlur={handleLaborNumberBlur}
              handleFillCurrentGps={handleFillCurrentGps}
            />
          )}

          {effectiveSettingsTab === "taxes" && (
            <BranchTaxChargesPanel
              translations={translations}
              branchSetting={branchSetting}
              setBranchSetting={setBranchSetting}
              branchCurrency={branchCurrency}
              taxOptions={taxOptions}
              selectedTaxesOption={selectedTaxesOption}
              switchesDisabled={switchesDisabled}
              saving={saving}
              handleTaxSelection={handleTaxSelection}
              handleOpenAddCharge={handleOpenAddCharge}
              handleOpenEditCharge={handleOpenEditCharge}
              handleOpenDeleteCharge={handleOpenDeleteCharge}
              handleToggleChargeStatus={handleToggleChargeStatus}
              handleOpenAddSpecial={handleOpenAddSpecial}
              handleOpenEditSpecial={handleOpenEditSpecial}
              handleOpenDeleteSpecial={handleOpenDeleteSpecial}
              handleToggleSpecialStatus={handleToggleSpecialStatus}
            />
          )}
        </div>
      </div>

      <BranchChargeModals
        translations={translations}
        saving={saving}
        pickerDateFormat={pickerDateFormat}
        isChargeModalOpen={isChargeModalOpen}
        setIsChargeModalOpen={setIsChargeModalOpen}
        chargeForm={chargeForm}
        setChargeForm={setChargeForm}
        handleSaveCharge={handleSaveCharge}
        handleToggleChargeDay={handleToggleChargeDay}
        handleToggleAllDays={handleToggleAllDays}
        handleOpenDeleteCharge={handleOpenDeleteCharge}
        isDeleteChargeModalOpen={isDeleteChargeModalOpen}
        setIsDeleteChargeModalOpen={setIsDeleteChargeModalOpen}
        chargeToDelete={chargeToDelete}
        handleConfirmDeleteCharge={handleConfirmDeleteCharge}
        isSpecialModalOpen={isSpecialModalOpen}
        setIsSpecialModalOpen={setIsSpecialModalOpen}
        specialForm={specialForm}
        setSpecialForm={setSpecialForm}
        handleSaveSpecial={handleSaveSpecial}
        handleOpenDeleteSpecial={handleOpenDeleteSpecial}
        isDeleteSpecialModalOpen={isDeleteSpecialModalOpen}
        setIsDeleteSpecialModalOpen={setIsDeleteSpecialModalOpen}
        specialToDelete={specialToDelete}
        handleConfirmDeleteSpecial={handleConfirmDeleteSpecial}
      />
    </>
  );
};

export default BranchSettingsTab;