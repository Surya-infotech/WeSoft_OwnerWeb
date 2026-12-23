import { formatCurrencyFromDetails } from "../../../../utils/FormatCurrency";
import { normalizeScaleBarcodeConfig } from "../../../../utils/scaleBarcodeParser";

export const parseYmdToDate = (ymd) => {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd).trim())) return null;
  const [y, m, d] = String(ymd).trim().split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const formatDateToYmd = (dateObj) => {
  if (!dateObj) return "";
  const d = new Date(dateObj);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const DAY_SHORT = { Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat", Sunday: "Sun" };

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

export const getOptionWiseExamples = (type) => {
  const sampleAmounts = type === "nearest_integer"
    ? [12.52, 12.49]
    : type === "round_down"
      ? [12.52, 12.99]
      : type === "nearest_05"
        ? [12.52, 12.58]
        : type === "nearest_10"
          ? [12.52, 12.57]
          : [12.52, 12.01];

  return sampleAmounts.map((raw) => ({
    raw,
    rounded: calculateRoundOff(raw, type),
  }));
};

export const PEAK_DAY_OPTIONS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEPOSIT_TRIGGERS = ["always", "min_party_size", "peak_hours", "vip_areas"];
const DEPOSIT_MODES = ["flat_per_booking", "per_guest"];
const EXCEED_BILL_POLICIES = ["no_refund", "refund_difference"];
const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const DEFAULT_RESERVATION_SETTINGS = {
  defaultDurationMinutes: 90,
  bufferMinutes: 15,
  holdPendingSlots: true,
  allowCustomerTablePick: true,
  posWarningMinutesBefore: 60,
  noShowGraceMinutes: 15,
  requireDeposit: false,
  depositTrigger: "min_party_size",
  minPartySizeForDeposit: 6,
  peakDays: ["Fri", "Sat", "Sun"],
  peakStartTime: "18:00",
  peakEndTime: "23:00",
  vipAreaIds: [],
  vipMembershipWaivesDeposit: false,
  depositMode: "flat_per_booking",
  depositAmount: 0,
  pendingPaymentHoldMinutes: 15,
  freeCancellationHoursBefore: 24,
  partialRefundHoursBefore: 4,
  partialRefundPercent: 50,
  forfeitOnNoShow: true,
  ifDepositExceedsBill: "no_refund",
};

export const DEPOSIT_NUMERIC_FIELDS = {
  minPartySizeForDeposit: { key: "minPartySizeForDeposit", min: 1, max: 100, defaultValue: DEFAULT_RESERVATION_SETTINGS.minPartySizeForDeposit },
  pendingPaymentHoldMinutes: { key: "pendingPaymentHoldMinutes", min: 5, max: 120, defaultValue: DEFAULT_RESERVATION_SETTINGS.pendingPaymentHoldMinutes },
  freeCancellationHoursBefore: { key: "freeCancellationHoursBefore", min: 0, max: 720, defaultValue: DEFAULT_RESERVATION_SETTINGS.freeCancellationHoursBefore },
  partialRefundHoursBefore: { key: "partialRefundHoursBefore", min: 0, max: 720, defaultValue: DEFAULT_RESERVATION_SETTINGS.partialRefundHoursBefore },
  partialRefundPercent: { key: "partialRefundPercent", min: 0, max: 100, defaultValue: DEFAULT_RESERVATION_SETTINGS.partialRefundPercent },
};

export const RESERVATION_NUMERIC_FIELDS = [
  { key: "defaultDurationMinutes", labelKey: "defaultslotdurationmins", placeholderKey: "defaultslotdurationplaceholder", min: 15, max: 480, defaultValue: DEFAULT_RESERVATION_SETTINGS.defaultDurationMinutes },
  { key: "bufferMinutes", labelKey: "buffertimebetweenbookings", placeholderKey: "buffertimeplaceholder", min: 0, max: 180, defaultValue: DEFAULT_RESERVATION_SETTINGS.bufferMinutes },
  { key: "posWarningMinutesBefore", labelKey: "poswalkinwarningmins", placeholderKey: "poswarningplaceholder", min: 0, max: 240, defaultValue: DEFAULT_RESERVATION_SETTINGS.posWarningMinutesBefore },
  { key: "noShowGraceMinutes", labelKey: "noshowgracemins", placeholderKey: "noshowgraceplaceholder", min: 0, max: 120, defaultValue: DEFAULT_RESERVATION_SETTINGS.noShowGraceMinutes },
];

export const DEFAULT_LABOR_SETTINGS = {
  earlyClockInGraceMins: 10,
  lateClockInThresholdMins: 10,
  requireScheduleToClockIn: false,
  autoPaidBreakMinutes: 0,
  enableGpsGeofence: false,
  branchLat: "",
  branchLng: "",
  radiusMeters: 150,
};

export const LABOR_NUMERIC_FIELDS = [
  { key: "earlyClockInGraceMins", labelKey: "earlyclockingracemins", placeholderKey: "earlyclockinplaceholder", min: 0, max: 120, defaultValue: DEFAULT_LABOR_SETTINGS.earlyClockInGraceMins },
  { key: "lateClockInThresholdMins", labelKey: "lateclockinthresholdmins", placeholderKey: "lateclockinplaceholder", min: 0, max: 120, defaultValue: DEFAULT_LABOR_SETTINGS.lateClockInThresholdMins },
  { key: "autoPaidBreakMinutes", labelKey: "autopaidbreakmins", placeholderKey: "autopaidbreakplaceholder", min: 0, max: 180, defaultValue: DEFAULT_LABOR_SETTINGS.autoPaidBreakMinutes },
];

const normalizeLaborSettings = (rawLab) => {
  const raw = rawLab && typeof rawLab === "object" ? rawLab : {};
  const toInt = (val, def, min = 0, max = Infinity) => {
    if (val === "" || val === null || val === undefined) return def;
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) return def;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };
  const parseCoord = (val) => {
    if (val === "" || val === null || val === undefined) return "";
    const parsed = Number(val);
    return Number.isFinite(parsed) ? String(parsed) : "";
  };
  return {
    earlyClockInGraceMins: toInt(raw.earlyClockInGraceMins, DEFAULT_LABOR_SETTINGS.earlyClockInGraceMins, 0, 120),
    lateClockInThresholdMins: toInt(raw.lateClockInThresholdMins, DEFAULT_LABOR_SETTINGS.lateClockInThresholdMins, 0, 120),
    requireScheduleToClockIn: raw.requireScheduleToClockIn !== undefined ? Boolean(raw.requireScheduleToClockIn) : DEFAULT_LABOR_SETTINGS.requireScheduleToClockIn,
    autoPaidBreakMinutes: toInt(raw.autoPaidBreakMinutes, DEFAULT_LABOR_SETTINGS.autoPaidBreakMinutes, 0, 180),
    enableGpsGeofence: raw.enableGpsGeofence !== undefined ? Boolean(raw.enableGpsGeofence) : DEFAULT_LABOR_SETTINGS.enableGpsGeofence,
    branchLat: parseCoord(raw.branchLat),
    branchLng: parseCoord(raw.branchLng),
    radiusMeters: toInt(raw.radiusMeters, DEFAULT_LABOR_SETTINGS.radiusMeters, 25, 5000),
  };
};

export const serializeLaborSettings = (lab) => {
  const norm = normalizeLaborSettings(lab);
  const latNum = norm.branchLat === "" ? null : Number(norm.branchLat);
  const lngNum = norm.branchLng === "" ? null : Number(norm.branchLng);
  return {
    ...norm,
    branchLat: Number.isFinite(latNum) ? latNum : null,
    branchLng: Number.isFinite(lngNum) ? lngNum : null,
  };
};

export const normalizeReservationSettings = (rawRes) => {
  const raw = rawRes && typeof rawRes === "object" ? rawRes : {};
  const toInt = (val, def, min = 0, max = Infinity) => {
    if (val === "" || val === null || val === undefined) return def;
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) return def;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };
  const toMoney = (val, def = 0) => {
    if (val === "" || val === null || val === undefined) return def;
    const parsed = Number(val);
    if (!Number.isFinite(parsed) || parsed < 0) return def;
    return Math.round(parsed * 100) / 100;
  };
  return {
    defaultDurationMinutes: toInt(raw.defaultDurationMinutes, DEFAULT_RESERVATION_SETTINGS.defaultDurationMinutes, 15, 480),
    bufferMinutes: toInt(raw.bufferMinutes, DEFAULT_RESERVATION_SETTINGS.bufferMinutes, 0, 180),
    holdPendingSlots: raw.holdPendingSlots !== undefined ? Boolean(raw.holdPendingSlots) : DEFAULT_RESERVATION_SETTINGS.holdPendingSlots,
    allowCustomerTablePick: raw.allowCustomerTablePick !== undefined ? Boolean(raw.allowCustomerTablePick) : DEFAULT_RESERVATION_SETTINGS.allowCustomerTablePick,
    posWarningMinutesBefore: toInt(raw.posWarningMinutesBefore, DEFAULT_RESERVATION_SETTINGS.posWarningMinutesBefore, 0, 240),
    noShowGraceMinutes: toInt(raw.noShowGraceMinutes, DEFAULT_RESERVATION_SETTINGS.noShowGraceMinutes, 0, 120),
    requireDeposit: raw.requireDeposit !== undefined ? Boolean(raw.requireDeposit) : DEFAULT_RESERVATION_SETTINGS.requireDeposit,
    depositTrigger: DEPOSIT_TRIGGERS.includes(raw.depositTrigger) ? raw.depositTrigger : DEFAULT_RESERVATION_SETTINGS.depositTrigger,
    minPartySizeForDeposit: toInt(raw.minPartySizeForDeposit, DEFAULT_RESERVATION_SETTINGS.minPartySizeForDeposit, 1, 100),
    peakDays: Array.isArray(raw.peakDays)
      ? [...new Set(raw.peakDays.map((d) => String(d || "").trim()).filter((d) => PEAK_DAY_OPTIONS.includes(d)))]
      : [...DEFAULT_RESERVATION_SETTINGS.peakDays],
    peakStartTime: HHMM_REGEX.test(String(raw.peakStartTime || "").trim())
      ? String(raw.peakStartTime).trim()
      : DEFAULT_RESERVATION_SETTINGS.peakStartTime,
    peakEndTime: HHMM_REGEX.test(String(raw.peakEndTime || "").trim())
      ? String(raw.peakEndTime).trim()
      : DEFAULT_RESERVATION_SETTINGS.peakEndTime,
    vipAreaIds: Array.isArray(raw.vipAreaIds)
      ? [...new Set(raw.vipAreaIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))]
      : [],
    vipMembershipWaivesDeposit: raw.vipMembershipWaivesDeposit !== undefined
      ? Boolean(raw.vipMembershipWaivesDeposit)
      : DEFAULT_RESERVATION_SETTINGS.vipMembershipWaivesDeposit,
    depositMode: DEPOSIT_MODES.includes(raw.depositMode) ? raw.depositMode : DEFAULT_RESERVATION_SETTINGS.depositMode,
    depositAmount: toMoney(raw.depositAmount, DEFAULT_RESERVATION_SETTINGS.depositAmount),
    pendingPaymentHoldMinutes: toInt(raw.pendingPaymentHoldMinutes, DEFAULT_RESERVATION_SETTINGS.pendingPaymentHoldMinutes, 5, 120),
    freeCancellationHoursBefore: toInt(raw.freeCancellationHoursBefore, DEFAULT_RESERVATION_SETTINGS.freeCancellationHoursBefore, 0, 720),
    partialRefundHoursBefore: toInt(raw.partialRefundHoursBefore, DEFAULT_RESERVATION_SETTINGS.partialRefundHoursBefore, 0, 720),
    partialRefundPercent: toInt(raw.partialRefundPercent, DEFAULT_RESERVATION_SETTINGS.partialRefundPercent, 0, 100),
    forfeitOnNoShow: raw.forfeitOnNoShow !== undefined ? Boolean(raw.forfeitOnNoShow) : DEFAULT_RESERVATION_SETTINGS.forfeitOnNoShow,
    ifDepositExceedsBill: EXCEED_BILL_POLICIES.includes(raw.ifDepositExceedsBill)
      ? raw.ifDepositExceedsBill
      : DEFAULT_RESERVATION_SETTINGS.ifDepositExceedsBill,
  };
};

export const buildDepositPolicyPreview = (resSettings, branchCurrency) => {
  const s = normalizeReservationSettings(resSettings);
  if (!s.requireDeposit) return "";
  const formattedAmt = branchCurrency?.currencysymbol
    ? formatCurrencyFromDetails(s.depositAmount, branchCurrency)
    : String(s.depositAmount);
  const modeLabel = s.depositMode === "per_guest" ? "per guest" : "per booking";

  let triggerText = "All reservations";
  if (s.depositTrigger === "min_party_size") {
    triggerText = `Party ≥ ${s.minPartySizeForDeposit} guests`;
  } else if (s.depositTrigger === "peak_hours") {
    const daysText = s.peakDays.length > 0 ? s.peakDays.join(", ") : "No days";
    triggerText = `${daysText} (${s.peakStartTime}–${s.peakEndTime})`;
  } else if (s.depositTrigger === "vip_areas") {
    triggerText = `${s.vipAreaIds.length} VIP area(s)`;
  }

  const cancelText = s.freeCancellationHoursBefore > 0
    ? `Free cancel ≥ ${s.freeCancellationHoursBefore}h before`
    : "Non-refundable";
  const partialText = s.partialRefundPercent > 0 && s.partialRefundHoursBefore < s.freeCancellationHoursBefore
    ? ` • ${s.partialRefundPercent}% refund ≥ ${s.partialRefundHoursBefore}h`
    : "";
  const vipText = s.vipMembershipWaivesDeposit ? " • VIP pass waived" : "";
  const noShowText = s.forfeitOnNoShow ? " • No-Show forfeited" : "";

  return `${formattedAmt} ${modeLabel} • ${triggerText} • ${cancelText}${partialText}${vipText}${noShowText}`;
};

export const getTaxDisplayValue = (tax) => {
  if (!tax) return "";
  if (tax.taxtype === "percentage") {
    return `${tax.price}%`;
  }
  const formattedAmount = formatCurrencyFromDetails(tax.price, tax);
  const currencyCode = tax.currency ? `${tax.currency} ` : "";
  return `${currencyCode}${formattedAmount}`;
};

export const createEmptyBranchSetting = () => ({
  pos: false,
  tablereservation: false,
  reservationSettings: { ...DEFAULT_RESERVATION_SETTINGS },
  laborSettings: { ...DEFAULT_LABOR_SETTINGS },
  scaleBarcodeConfig: normalizeScaleBarcodeConfig({}),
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
  ordertypes: [
    { ordertypeid: 1, ordertypename: "Delivery", isEnabled: false, taxes: [] },
    { ordertypeid: 2, ordertypename: "Pickup", isEnabled: false, taxes: [] },
    { ordertypeid: 3, ordertypename: "Takeaway", isEnabled: false, taxes: [] },
    { ordertypeid: 4, ordertypename: "Dine-in", isEnabled: false, taxes: [] },
  ],
  afterHoursOrdering: {
    status: false,
    allowedOrderTypes: [],
  },
  additionalCharges: [],
  specialDayCharges: [],
});

/** Normalizes GET response for branch settings. */
export const normalizeBranchSetting = (payload) => {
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
      laborSettings: { ...DEFAULT_LABOR_SETTINGS },
      scaleBarcodeConfig: normalizeScaleBarcodeConfig({}),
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
        allowedOrderTypes: [],
      },
      additionalCharges: [],
      specialDayCharges: [],
    };
  }

  const payloadTypes = Array.isArray(raw.ordertypes) ? raw.ordertypes : [];
  const normalizedOrderTypes = defaultTypes.map((def) => {
    const matched = payloadTypes.find((t) => t.ordertypename?.toLowerCase() === def.ordertypename.toLowerCase());
    if (matched) {
      return {
        ordertypeid: matched.ordertypeid || def.ordertypeid,
        ordertypename: matched.ordertypename,
        isEnabled: asBool(matched.isEnabled, false),
        taxes: Array.isArray(matched.taxes) ? matched.taxes.map((t) => ({ taxid: t.taxid, taxname: t.taxname })) : [],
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
    allowedOrderTypes: Array.isArray(rawAfterHours.allowedOrderTypes) ? rawAfterHours.allowedOrderTypes : [],
  };

  return {
    pos: asBool(raw.pos, false),
    tablereservation: asBool(raw.tablereservation, false),
    reservationSettings: normalizeReservationSettings(raw.reservationSettings),
    laborSettings: normalizeLaborSettings(raw.laborSettings),
    scaleBarcodeConfig: normalizeScaleBarcodeConfig(raw.scaleBarcodeConfig),
    assigntochef: asBool(raw.assigntochef ?? raw.assignToChef, false),
    showbranchonuserside: asBool(raw.showbranchonuserside ?? raw.showBranchOnUserSide, true),
    roundoff: roundoffStatus,
    roundoffType,
    taxes: Array.isArray(raw.taxes) ? raw.taxes.map((t) => ({ taxid: t.taxid, taxname: t.taxname })) : [],
    taxApplicationMode: raw.taxApplicationMode || "apply_all",
    itemTaxOverridesBranch: asBool(raw.itemTaxOverridesBranch, true),
    itemTaxOverridesOrderType: asBool(raw.itemTaxOverridesOrderType, true),
    orderTypeTaxOverridesBranch: asBool(raw.orderTypeTaxOverridesBranch, true),
    inclusiveTaxIncreasesPrice: asBool(raw.inclusiveTaxIncreasesPrice, false),
    ordertypes: normalizedOrderTypes,
    afterHoursOrdering: normalizedAfterHours,
    additionalCharges: normalizedCharges,
    specialDayCharges: normalizedSpecial,
  };
};

export const responseHasBranchSettingDoc = (data) =>
  !!(data?.branchSetting && typeof data.branchSetting === "object");
