import {
  getOrderItemBaseLineAmount,
  isWeightedOrderItem,
} from "../../../utils/scaleBarcodeParser";
import {
  DEFAULT_ORDER_PRINT_SETTINGS,
  formatFullBranchAddress,
} from "../../../utils/bluetoothPrinter";

export const lineKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

/** Add-ons from item document (see OwnerPanel/Home/pos-controller get_itemcategory -> item.addons). */
export const getAddonsForItem = (item) => {
  const raw = item?.addons;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a) => ({
      id: a.addonid ?? a._id,
      name: a.addonname ?? "",
      price: Number(a.price) || 0,
    }))
    .filter((a) => a.id != null && a.name !== "");
};

/** Maps itemtype (e.g. Veg / Non-Veg) to veg | nonveg | null */
export const getItemDietKind = (item) => {
  if (!item) return null;
  if (item.isVeg === true || item.isveg === true) return "veg";
  if (item.isVeg === false || item.isveg === false) return "nonveg";
  if (item.isNonVeg === true || item.isnonveg === true) return "nonveg";

  const raw = item?.itemtype ?? item?.itemType ?? item?.foodtype ?? item?.foodType ?? item?.type ?? item?.dietKind ?? item?.diet ?? "";
  const s = String(raw).trim().toLowerCase();
  const compact = s.replace(/-/g, "").replace(/\s+/g, "");
  if (compact === "nonveg" || compact === "nonvegetarian") return "nonveg";
  if (s === "vegetarian" || compact === "vegetarian" || compact === "veg") return "veg";
  return null;
};

const lineUnitTotal = (line) => {
  const base = Number(line?.price) || 0;
  const addonSum = (line?.addons ?? []).reduce(
    (s, a) => s + (Number(a?.price) || 0),
    0,
  );
  return base + addonSum;
};

const resolvePositiveQty = (val) => {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : 1;
};

export const lineTotal = (line) => {
  if (isWeightedOrderItem(line)) {
    const baseAmount = getOrderItemBaseLineAmount(line);
    const addonSum = (line?.addons ?? []).reduce(
      (s, a) => s + (Number(a?.price) || 0),
      0,
    );
    return baseAmount + addonSum;
  }
  const unit = lineUnitTotal(line);
  const q = resolvePositiveQty(line?.quantity);
  return unit * q;
};

export const normalizeSpecialRequest = (value) => String(value ?? "").trim();

/** Stable key for comparing addon sets on cart lines (order-independent). */
const cartLineAddonSignature = (addons) =>
  (addons ?? [])
    .map((a) => String(a.id ?? a.addonid ?? ""))
    .filter(Boolean)
    .sort()
    .join("|");

export const cartLinesMatchForMerge = (line, itemid, addonsList, specialRequest, isDeal = false, dealsbundlesid = null, isWeightItem = false) => {
  if (isWeightItem || isWeightedOrderItem(line)) {
    return false;
  }
  if (isDeal || line.isDeal) {
    return (
      Boolean(line.isDeal) === Boolean(isDeal) &&
      String(line.dealsbundlesid) === String(dealsbundlesid) &&
      cartLineAddonSignature(line.addons) === cartLineAddonSignature(addonsList) &&
      normalizeSpecialRequest(line.specialRequest) === normalizeSpecialRequest(specialRequest)
    );
  }
  return (
    String(line.itemid) === String(itemid) &&
    cartLineAddonSignature(line.addons) === cartLineAddonSignature(addonsList) &&
    normalizeSpecialRequest(line.specialRequest) === normalizeSpecialRequest(specialRequest)
  );
};

/** Resolves priority active charges: Special Day Charges take priority over regular Additional Charges */
const resolveActiveCharges = (posPayload) => {
  if (!posPayload) return [];
  const now = new Date();
  const todayDayName = now.toLocaleDateString("en-US", { weekday: "long" });

  const getYmd = (d) => {
    if (!d) return "";
    if (typeof d === "string") {
      const s = d.trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    }
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return "";
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const todayYmd = `${y}-${m}-${d}`;

  const activeSpecialDay = (posPayload?.specialDayCharges || []).filter((c) => {
    if (!c.status) return false;
    const startYmd = getYmd(c.startDate);
    const endYmd = getYmd(c.endDate) || startYmd;
    if (!startYmd) return false;
    return todayYmd >= startYmd && todayYmd <= endYmd;
  });

  if (activeSpecialDay.length > 0) {
    return activeSpecialDay;
  }

  return (posPayload?.additionalCharges || []).filter(
    (c) => c.status && Array.isArray(c.applicableDays) && c.applicableDays.includes(todayDayName),
  );
};

/** Resolves deduped tax list for branch/orderType/item using POS tax override rules. */
const resolveApplicableTaxes = ({ posPayload, selectedOrderTypeId, itemTaxes = [], includeLevelTag = false }) => {
  const mode = posPayload?.taxApplicationMode || "apply_all";
  const orderTypeTaxOverridesBranch = Boolean(posPayload?.orderTypeTaxOverridesBranch);
  const itemTaxOverridesBranch = Boolean(posPayload?.itemTaxOverridesBranch);
  const itemTaxOverridesOrderType = Boolean(posPayload?.itemTaxOverridesOrderType);

  const rawBranchTaxes = Array.isArray(posPayload?.branchTaxes) ? posPayload.branchTaxes : [];
  let rawOrderTypeTaxes = [];
  if (selectedOrderTypeId && selectedOrderTypeId !== "quick") {
    const ot = (posPayload?.orderTypeDetails || []).find(
      (t) => String(t.ordertypeid) === String(selectedOrderTypeId),
    );
    if (ot && Array.isArray(ot.taxes)) {
      rawOrderTypeTaxes = ot.taxes;
    }
  }

  const tag = (list, level) => (includeLevelTag ? list.map((t) => ({ ...t, taxLevel: level })) : [...list]);

  let applicable = [];
  if (mode === "branch_level") {
    applicable = tag(rawBranchTaxes, "branch");
  } else if (mode === "ordertype_level") {
    const src = rawOrderTypeTaxes.length > 0 ? rawOrderTypeTaxes : rawBranchTaxes;
    const lvl = rawOrderTypeTaxes.length > 0 ? "ordertype" : "branch";
    applicable = tag(src, lvl);
  } else if (mode === "item_level") {
    applicable = tag(itemTaxes, "item");
  } else {
    let finalBranch = tag(rawBranchTaxes, "branch");
    let finalOrderType = tag(rawOrderTypeTaxes, "ordertype");
    let finalItem = tag(itemTaxes, "item");

    if (itemTaxOverridesBranch && finalItem.length > 0) finalBranch = [];
    if (itemTaxOverridesOrderType && finalItem.length > 0) finalOrderType = [];
    if (orderTypeTaxOverridesBranch && finalOrderType.length > 0) finalBranch = [];

    applicable = [...finalBranch, ...finalOrderType, ...finalItem];
  }

  return Array.from(new Map(applicable.map((t) => [t.taxid ?? t.taxname, t])).values());
};

/** Computes POS Card Display Price dynamically according to inclusiveTaxIncreasesPrice setting */
export const getPOSCardPrice = (item, posPayload, selectedOrderTypeId) => {
  const rawPrice = Number(item?.price) || 0;
  if (!posPayload?.inclusiveTaxIncreasesPrice) {
    return rawPrice;
  }

  const itemTaxes = Array.isArray(item?.taxes) ? item.taxes : [];
  const combinedTaxes = resolveApplicableTaxes({ posPayload, selectedOrderTypeId, itemTaxes });

  const incPercent = combinedTaxes
    .filter(
      (t) =>
        String(t.taxcomputation ?? "exclusive").toLowerCase() === "inclusive" &&
        String(t.taxtype ?? "percentage").toLowerCase() === "percentage",
    )
    .reduce((sum, t) => sum + (Number(t.price) || 0) / 100, 0);

  const incFixed = combinedTaxes
    .filter(
      (t) =>
        String(t.taxcomputation ?? "exclusive").toLowerCase() === "inclusive" &&
        String(t.taxtype ?? "percentage").toLowerCase() === "fixed",
    )
    .reduce((sum, t) => sum + (Number(t.price) || 0), 0);

  const displayPrice = rawPrice * (1 + incPercent) + incFixed;
  return Number(displayPrice.toFixed(2));
};

/** Labels from GetItemDetails `orderTypeDetails[].ordertypename` mapped to i18n when available. */
export const orderTypeTabLabel = (tab, translations) => {
  if (tab.kind === "quick") {
    return translations.quickorder;
  }
  const name = String(tab.ordertypename ?? "").trim();
  const compact = name.toLowerCase().replace(/[\s_-]+/g, "");
  if (compact === "takeaway" && translations.takeaway) return translations.takeaway;
  if ((compact === "dinein" || compact === "dine-in") && translations.dinein)
    return translations.dinein;
  if (compact === "pickup" && translations.pickup) return translations.pickup;
  if (compact === "delivery" && translations.delivery) return translations.delivery;
  return name || tab.id;
};

export const isDeliveryOrderTypeName = (ordertypename) =>
  String(ordertypename ?? "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "") === "delivery";

export const isDineInOrderTypeName = (ordertypename) =>
  String(ordertypename ?? "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "") === "dinein";

/** Tabs: Quick Order only when `pos` is true; then each `orderTypeDetails` row by id. */
export const buildPosOrderTypeTabs = (posPayload) => {
  const tabs = [];
  if (posPayload && posPayload.pos === true) {
    tabs.push({
      id: "quick",
      kind: "quick",
      ordertypename: "Quick Order",
    });
  }
  const details = Array.isArray(posPayload?.orderTypeDetails)
    ? posPayload.orderTypeDetails
    : [];
  for (const ot of details) {
    const id =
      ot?.ordertypeid != null && ot.ordertypeid !== ""
        ? String(ot.ordertypeid)
        : null;
    if (!id) continue;
    tabs.push({
      id,
      kind: "api",
      ordertypeid: ot.ordertypeid,
      ordertypename: String(ot.ordertypename ?? "").trim() || id,
    });
  }
  return tabs;
};

export const POS_PAYMENT_METHODS = [
  { id: "online", translationKey: "pospaymentonline" },
  { id: "cash", translationKey: "pospaymentcash" },
];

export const isDealScheduleAvailable = (deal) => {
  if (!deal) return false;
  if (deal.isAvailable) return true;
  const badge = String(deal.availabilityBadge || "").trim().toLowerCase();
  return badge === "available" || badge === "available today" || badge === "limited offer";
};

/** 5-Stage POS billing, tax, charge, discount, roundoff, and earn-points computation. */
export const computePosBilling = ({
  cartLines,
  cartSubtotal,
  posPayload,
  selectedOrderTypeId,
  appliedCoupon,
  appliedMembership,
  membershipRemovedByUser,
  loyaltyLookup,
  orderPhoneNumber,
}) => {
  if (!cartLines || cartLines.length === 0) {
    return {
      rows: [],
      subtotal: 0,
      discountAmount: 0,
      discount: 0,
      loyaltyPointsDiscount: 0,
      estimatedEarnPoints: 0,
      netSubtotal: 0,
      coupon: null,
      beforeTaxCharges: [],
      afterTaxCharges: [],
      totalTax: 0,
      roundoff: { status: false, roundedAmount: 0, roundtype: null },
      grandTotal: 0,
    };
  }

  const parsedDec = Number(posPayload?.decimal);
  const dec = Number.isFinite(parsedDec) ? Math.max(0, parsedDec) : 2;
  const roundToDec = (val) => parseFloat((Number(val) || 0).toFixed(dec));

  // STAGE 1: Cart Subtotal & Pre-Tax Membership + Coupon Discounts
  const sub = roundToDec(cartSubtotal);
  const activeMemberObj = appliedMembership && !membershipRemovedByUser && sub > 0 ? appliedMembership : null;
  const rawMemberDiscount = activeMemberObj
    ? roundToDec(Math.min(sub, Math.max(0, Number(activeMemberObj.membershipDiscountAmount || 0))))
    : 0;

  const computeCouponVal = (couponObj, baseSub) => {
    if (!couponObj || baseSub <= 0) return 0;
    const dType = String(couponObj.discounttype || "").toLowerCase();
    const dVal = Number(couponObj.discountvalue) || 0;
    let rawDisc = 0;
    if (dType === "percentage") {
      rawDisc = (baseSub * dVal) / 100;
      const cap = Number(couponObj.maxdiscountamount) || 0;
      if (cap > 0) rawDisc = Math.min(rawDisc, cap);
    } else {
      rawDisc = dVal;
    }
    return roundToDec(Math.min(baseSub, Math.max(0, rawDisc)));
  };

  const allowStacking = Boolean(activeMemberObj?.allowCouponStacking);
  const membershipDiscountAmount = activeMemberObj ? rawMemberDiscount : 0;
  const remainingAfterMembership = roundToDec(Math.max(0, sub - membershipDiscountAmount));
  const couponBlockedByMembership = Boolean(membershipDiscountAmount > 0 && !allowStacking);
  const couponCoveredByZeroRemaining = Boolean(
    activeMemberObj && membershipDiscountAmount > 0 && sub > 0 && remainingAfterMembership <= 0,
  );
  const useCoupon = Boolean(
    appliedCoupon &&
    sub > 0 &&
    !couponBlockedByMembership &&
    remainingAfterMembership > 0,
  );

  const effectiveMembership = activeMemberObj
    ? {
      ...activeMemberObj.membership,
      allowanceSavings: Number(activeMemberObj.allowanceSavings ?? activeMemberObj.membership?.allowanceSavings ?? 0),
      orderDiscount: Number(activeMemberObj.orderDiscount ?? activeMemberObj.membership?.discountamount ?? 0),
    }
    : null;

  let discountAmount = 0;
  let couponSnapshot = null;
  if (useCoupon && remainingAfterMembership > 0) {
    discountAmount = computeCouponVal(appliedCoupon, remainingAfterMembership);
    couponSnapshot = {
      ...appliedCoupon,
      discountamount: discountAmount,
    };
  }

  const netSubtotal = roundToDec(Math.max(0, sub - membershipDiscountAmount - discountAmount));
  const loyaltyProg = loyaltyLookup?.program || null;
  const loyaltyPointsDiscount = 0;
  const discountFactor = sub > 0 ? netSubtotal / sub : 1;

  // STAGE 2: Priority Charges & BEFORE TAX Charges
  const activeCharges = resolveActiveCharges(posPayload);
  let totalBeforeTaxChargeAmount = 0;
  const beforeTaxCharges = activeCharges
    .filter((c) => c.applicationtiming === "before_tax")
    .map((c) => {
      const name = c.chargename || c.eventname || "";
      const val = Number(c.chargevalue) || 0;
      const chargetype = String(c.chargetype || "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
      const amount = roundToDec(chargetype === "percentage" ? (netSubtotal * val) / 100 : val);
      totalBeforeTaxChargeAmount = roundToDec(totalBeforeTaxChargeAmount + amount);
      return {
        id: c.chargeid || c.specialdayid || name,
        name,
        chargetype,
        applicationtiming: "before_tax",
        val,
        amount,
      };
    });

  // STAGE 3: Calculate Exclusive Taxes
  let totalExclusiveTax = 0;
  const taxSummaryMap = new Map();

  const addTaxBreakdown = (tax, baseAmount, level, itemQty = 1) => {
    if (!tax || !tax.taxname) return;
    const taxcomputation = String(tax.taxcomputation ?? "exclusive").toLowerCase();
    if (taxcomputation === "inclusive") return;

    const taxid = tax.taxid ?? tax.taxname;
    const taxname = tax.taxname;
    const taxtype = String(tax.taxtype ?? "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
    const rate = Number(tax.price) || 0;
    const isPct = taxtype === "percentage";

    const amount = roundToDec(isPct ? (baseAmount * rate) / 100 : (rate * itemQty));
    totalExclusiveTax = roundToDec(totalExclusiveTax + amount);

    if (taxSummaryMap.has(taxid)) {
      const existingTax = taxSummaryMap.get(taxid);
      existingTax.amount = roundToDec(existingTax.amount + amount);
    } else {
      taxSummaryMap.set(taxid, {
        taxid,
        taxname,
        taxtype,
        taxcomputation,
        taxLevel: level || tax.taxLevel || "branch",
        rate,
        amount,
        isPct,
        isInc: false,
      });
    }
  };

  for (const line of cartLines) {
    const itemTaxes = Array.isArray(line.taxes) ? line.taxes : [];
    const lineSub = roundToDec(lineTotal(line));
    const dedupedTaxes = resolveApplicableTaxes({
      posPayload,
      selectedOrderTypeId,
      itemTaxes,
      includeLevelTag: true,
    });

    const lineRatio = sub > 0 ? lineSub / sub : 0;
    const discountedLineSub = lineSub * discountFactor;
    const lineTaxableBase = discountedLineSub + lineRatio * totalBeforeTaxChargeAmount;
    const lineQty = isWeightedOrderItem(line) ? 1 : Math.max(1, Number(line.quantity) || 1);

    dedupedTaxes.forEach((tax) => {
      addTaxBreakdown(tax, lineTaxableBase, tax.taxLevel, lineQty);
    });
  }

  // STAGE 4: Calculate AFTER TAX Charges
  const afterTaxBase = netSubtotal + totalBeforeTaxChargeAmount + totalExclusiveTax;
  let totalAfterTaxChargeAmount = 0;
  const afterTaxCharges = activeCharges
    .filter((c) => c.applicationtiming === "after_tax")
    .map((c) => {
      const name = c.chargename || c.eventname || "";
      const val = Number(c.chargevalue) || 0;
      const chargetype = String(c.chargetype || "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
      const amount = roundToDec(chargetype === "percentage" ? (afterTaxBase * val) / 100 : val);
      totalAfterTaxChargeAmount = roundToDec(totalAfterTaxChargeAmount + amount);
      return {
        id: c.chargeid || c.specialdayid || name,
        name,
        chargetype,
        applicationtiming: "after_tax",
        val,
        amount,
      };
    });

  // STAGE 5: Round Off & Grand Total
  const rawGrand = roundToDec(netSubtotal + totalBeforeTaxChargeAmount + totalExclusiveTax + totalAfterTaxChargeAmount);
  let grandTotal = rawGrand;
  let roundoffObj = { status: false, roundedAmount: 0, roundtype: null, displayLabel: null };

  if (posPayload?.roundoff?.status) {
    const rawRoundType = String(
      posPayload.roundoff.roundoffType ||
      posPayload.roundoff.roundofftype ||
      posPayload.roundoff.roundtype ||
      "nearest"
    ).toLowerCase();

    let rType = "nearest";
    let displayLabel = "nearest";

    if (rawRoundType.includes("up")) {
      rType = "up";
      displayLabel = "round up";
      grandTotal = Math.ceil(rawGrand);
    } else if (rawRoundType.includes("down")) {
      rType = "down";
      displayLabel = "round down";
      grandTotal = Math.floor(rawGrand);
    } else if (rawRoundType.includes("05") || rawRoundType.includes("0.05") || rawRoundType.includes("5 cent")) {
      rType = "nearest_05";
      displayLabel = "nearest 0.05";
      grandTotal = Math.round(rawGrand / 0.05) * 0.05;
    } else if (rawRoundType.includes("10") || rawRoundType.includes("0.10") || rawRoundType.includes("10 cent")) {
      rType = "nearest_10";
      displayLabel = "nearest 0.10";
      grandTotal = Math.round(rawGrand / 0.10) * 0.10;
    } else {
      rType = "nearest";
      displayLabel = "nearest";
      grandTotal = Math.round(rawGrand);
    }

    const scaleFactor = Math.pow(10, dec);
    grandTotal = roundToDec(Math.round(grandTotal * scaleFactor) / scaleFactor);
    roundoffObj = {
      status: true,
      roundtype: rType,
      roundoffType: rawRoundType,
      displayLabel,
      roundedAmount: roundToDec(grandTotal - rawGrand),
    };
  }

  const rows = Array.from(taxSummaryMap.values());
  const totalTax = totalExclusiveTax;

  let estimatedEarnPoints = 0;
  const hasCustomerIdentity = selectedOrderTypeId !== "quick" || Boolean(orderPhoneNumber?.trim());
  if (loyaltyProg && loyaltyLookup?.enabled && loyaltyLookup?.eligible && sub > 0 && hasCustomerIdentity) {
    const earnBasis = String(loyaltyProg.earnBasis || "subtotal_after_discount");
    const earnBase =
      earnBasis === "subtotal"
        ? sub
        : earnBasis === "grand_total"
          ? grandTotal
          : netSubtotal;
    const minSpend = Number(loyaltyProg.minOrderAmountToEarn || 0);
    const ptsPerUnit = Number(loyaltyProg.pointsPerCurrencyUnit || 0);
    const currencyUnit = Math.max(0.01, Number(loyaltyProg.currencyUnitAmount || 1));
    if (earnBase >= minSpend && ptsPerUnit > 0) {
      const rawPts = (earnBase / currencyUnit) * ptsPerUnit;
      if (loyaltyProg.earnRounding === "ceil") estimatedEarnPoints = Math.ceil(rawPts);
      else if (loyaltyProg.earnRounding === "round") estimatedEarnPoints = Math.round(rawPts);
      else estimatedEarnPoints = Math.floor(rawPts);
    }
  }

  return {
    rows,
    subtotal: sub,
    discountAmount,
    discount: discountAmount,
    membershipDiscountAmount,
    remainingAfterMembership,
    couponBlockedByMembership,
    couponCoveredByZeroRemaining,
    membership: effectiveMembership,
    loyaltyPointsDiscount,
    estimatedEarnPoints,
    netSubtotal,
    coupon: couponSnapshot,
    beforeTaxCharges,
    afterTaxCharges,
    totalTax,
    roundoff: roundoffObj,
    grandTotal,
  };
};

/** Builds POST body for PosAddOrder / PublicPosAddOrder. */
export const buildQuickOrderPayload = ({
  cartLines,
  cartSubtotal,
  posPayload,
  translations,
  selectedOrderTypeId,
  orderTypeTabs,
  findItemById,
  billingTaxComputation,
  appliedMembership,
  membershipRemovedByUser,
  appliedGiftCards,
}) => {
  let ordertype;
  if (selectedOrderTypeId === "quick") {
    ordertype = translations.quickorder;
  } else {
    const tab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
    ordertype =
      tab?.kind === "api" && tab.ordertypename
        ? tab.ordertypename
        : selectedOrderTypeId;
  }

  const totalBeforeTaxChargeAmount = (billingTaxComputation.beforeTaxCharges || []).reduce(
    (sum, c) => sum + (Number(c.amount) || 0),
    0,
  );

  const items = cartLines.map((line) => {
    let catalog = null;
    let itemtype = "";
    if (line.isDeal) {
      itemtype = line.itemtype || "Veg";
    } else {
      catalog = findItemById(line.itemid);
      itemtype = catalog?.itemtype ?? "";
    }
    const addons = (line.addons ?? []).map((a) => ({
      selected: true,
      addonid: a.id,
      addonname: a.name ?? "",
      price: Number(a.price) || 0,
    }));

    const itemTaxesRaw = Array.isArray(line.taxes) ? line.taxes : [];
    const lineSub = lineTotal(line);
    const dedupedTaxes = resolveApplicableTaxes({
      posPayload,
      selectedOrderTypeId,
      itemTaxes: itemTaxesRaw,
      includeLevelTag: true,
    });

    const lineRatio = cartSubtotal > 0 ? lineSub / cartSubtotal : 0;
    const lineTaxableBase = lineSub + lineRatio * totalBeforeTaxChargeAmount;
    const lineQty = isWeightedOrderItem(line) ? 1 : Math.max(1, Number(line.quantity) || 1);

    const appliedTaxes = dedupedTaxes.map((t) => {
      const taxtype = String(t.taxtype ?? "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
      const taxcomputation = String(t.taxcomputation ?? "exclusive").toLowerCase();
      const rate = Number(t.price) || 0;
      const isPct = taxtype === "percentage";
      const calculatedAmount = taxcomputation === "inclusive"
        ? 0
        : (isPct ? (lineTaxableBase * rate) / 100 : (rate * lineQty));

      return {
        taxid: t.taxid ?? t.taxname,
        taxname: t.taxname,
        taxtype,
        taxcomputation,
        taxLevel: t.taxLevel || "branch",
        price: rate,
        calculatedAmount: Number(calculatedAmount.toFixed(2)),
      };
    });

    const catalogTaxes = (line.taxes ?? []).map((t) => ({
      taxid: t.taxid,
      taxname: t.taxname,
      taxtype: t.taxtype || "percentage",
      taxcomputation: t.taxcomputation || "exclusive",
      price: Number(t.price) || 0,
    }));

    return {
      itemid: line.isDeal ? line.dealsbundlesid : line.itemid,
      name: line.itemname,
      menuid: line.menuid ?? catalog?.menuid ?? null,
      price: Number(line.price) || 0,
      quantity: resolvePositiveQty(line.quantity),
      pricingMode: isWeightedOrderItem(line) ? "weight" : "fixed",
      weightUnit: line.weightUnit || "kg",
      scannedBarcode: line.scannedBarcode || "",
      scaleEmbeddedPrice: line.scaleEmbeddedPrice ?? null,
      itemtype,
      specialInstructions: String(line.specialRequest ?? "").trim(),
      addons,
      taxes: catalogTaxes,
      appliedTaxes,
      isDeal: Boolean(line.isDeal),
      dealsbundlesid: line.dealsbundlesid ? Number(line.dealsbundlesid) : null,
      bundletype: line.bundletype || null,
      bundleItems: Array.isArray(line.bundleItems)
        ? line.bundleItems.map((bi) => ({
          itemid: bi.itemid,
          itemname: bi.itemname || bi.name || "",
          quantity: bi.quantity ?? bi.qty ?? 1,
          qty: bi.quantity ?? bi.qty ?? 1,
          isunlimited: Boolean(bi.isunlimited ?? bi.isUnlimited),
        }))
        : [],
    };
  });

  const taxes = billingTaxComputation.rows.map((t) => ({
    taxid: t.taxid,
    taxname: t.taxname,
    taxtype: t.taxtype,
    taxcomputation: t.taxcomputation,
    taxLevel: t.taxLevel || "branch",
    price: t.rate,
    calculatedAmount: t.amount,
  }));

  const additionalCharges = (billingTaxComputation.beforeTaxCharges || [])
    .concat(billingTaxComputation.afterTaxCharges || [])
    .map((c) => ({
      chargeid: c.id,
      name: c.name,
      amount: c.amount,
      chargetype: c.chargetype,
      chargevalue: c.val,
      applicationtiming: c.applicationtiming,
    }));

  return {
    subtotal: billingTaxComputation.subtotal,
    couponcode: billingTaxComputation.coupon?.couponcode || "",
    discountAmount: billingTaxComputation.discountAmount || 0,
    coupon: billingTaxComputation.coupon || null,
    memberCode: appliedMembership?.membership?.memberCode || "",
    membershipId: appliedMembership?.membership?.membershipid ?? null,
    removeMembership: membershipRemovedByUser,
    membershipDiscountAmount: billingTaxComputation.membershipDiscountAmount || 0,
    membership: billingTaxComputation.membership || null,
    loyaltyPointsDiscount: 0,
    pointsToRedeem: 0,
    giftCards: appliedGiftCards
      .filter((c) => Number(c.amount || 0) > 0)
      .map((c) => ({
        giftCardId: c.giftCardId,
        code: c.code,
        qrToken: c.qrToken || undefined,
        pin: c.pin || undefined,
        amount: Number(c.amount || 0),
      })),
    taxes,
    branchTaxes: taxes.filter((t) => t.taxLevel === "branch"),
    orderTypeTaxes: taxes.filter((t) => t.taxLevel === "ordertype"),
    itemTaxes: taxes.filter((t) => t.taxLevel === "item"),
    additionalCharges,
    roundoff: billingTaxComputation.roundoff,
    roundoffAmount: billingTaxComputation.roundoff?.roundedAmount ?? 0,
    grandTotal: billingTaxComputation.grandTotal,
    currency: posPayload?.currency ?? "",
    currencySymbol: posPayload?.currencysymbol ?? "",
    inclusiveTaxIncreasesPrice: Boolean(posPayload?.inclusiveTaxIncreasesPrice),
    taxApplicationMode: posPayload?.taxApplicationMode || "apply_all",
    itemTaxOverridesBranch: Boolean(posPayload?.itemTaxOverridesBranch),
    itemTaxOverridesOrderType: Boolean(posPayload?.itemTaxOverridesOrderType),
    orderTypeTaxOverridesBranch: Boolean(posPayload?.orderTypeTaxOverridesBranch),
    items,
    ordertype,
  };
};

/** Builds branchInfo and receiptOrderData payloads for POS thermal receipt printing. */
export const buildPosReceiptPrintArgs = ({
  createdOrder,
  body,
  cartSnapshot,
  billingSnapshot,
  effectiveTables,
  phoneNumber,
  paymentMethod,
  activeBranch,
  posPayload,
  posBusinessLogo,
  orderPrintSetting,
  orderTypeTabs,
  selectedOrderTypeId,
  isDineInOrderType,
}) => {
  const printSetting = orderPrintSetting || DEFAULT_ORDER_PRINT_SETTINGS;
  const currencySym =
    posPayload?.currencysymbol ||
    activeBranch?.currencysymbol ||
    activeBranch?.currencySymbol ||
    createdOrder?.currencysymbol ||
    createdOrder?.currencySymbol ||
    printSetting?.currencySymbol ||
    "₹";

  const branchInfo = {
    businessname:
      activeBranch?.businessname ||
      posPayload?.businessname ||
      posPayload?.branchDetails?.businessname ||
      "",
    branchname:
      activeBranch?.branchname ||
      posPayload?.branchDetails?.branchname ||
      posPayload?.branchname ||
      "SavoryOps",
    address:
      formatFullBranchAddress(activeBranch) ||
      formatFullBranchAddress(posPayload?.branchDetails) ||
      formatFullBranchAddress(posPayload) ||
      activeBranch?.address ||
      posPayload?.branchDetails?.address ||
      posPayload?.branchaddress ||
      "",
    phone:
      activeBranch?.phone ||
      posPayload?.branchDetails?.phone ||
      posPayload?.branchphone || "",
    businessLogo:
      posBusinessLogo ||
      activeBranch?.businessimageUrl ||
      activeBranch?.businessImageUrl ||
      printSetting?.businessLogo ||
      posPayload?.businessImageUrl ||
      activeBranch?.imageUrl ||
      "",
    currencySymbol: currencySym,
    currencysymbol: currencySym,
    currency: posPayload?.currency || activeBranch?.currency || "",
    decimal: activeBranch?.decimal ?? activeBranch?.Decimal ?? posPayload?.decimal ?? 2,
    thousandseparator: activeBranch?.thousandseparator ?? activeBranch?.thousandSeparator ?? posPayload?.thousandseparator ?? ",",
    decimalseparator: activeBranch?.decimalseparator ?? activeBranch?.decimalSeparator ?? posPayload?.decimalseparator ?? ".",
    currencyposition: activeBranch?.currencyposition ?? activeBranch?.currencyPosition ?? posPayload?.currencyposition ?? "left",
  };

  const resolvedTableNo = (
    createdOrder.areatabledetails?.flatMap((a) => (a.tables || []).map((t) => t.tableno)) ||
    effectiveTables.map((t) => t.tableno ?? t.label)
  ).filter(Boolean).join(", ");

  const receiptOrderData = {
    ...body,
    ...createdOrder,
    currencySymbol: currencySym,
    currencysymbol: currencySym,
    currency: posPayload?.currency || activeBranch?.currency || createdOrder.currency || "",
    decimal: createdOrder.decimal ?? activeBranch?.decimal ?? activeBranch?.Decimal ?? posPayload?.decimal ?? 2,
    thousandseparator: createdOrder.thousandseparator ?? createdOrder.thousandSeparator ?? activeBranch?.thousandseparator ?? activeBranch?.thousandSeparator ?? posPayload?.thousandseparator ?? ",",
    decimalseparator: createdOrder.decimalseparator ?? createdOrder.decimalSeparator ?? activeBranch?.decimalseparator ?? activeBranch?.decimalSeparator ?? posPayload?.decimalseparator ?? ".",
    currencyposition: createdOrder.currencyposition ?? createdOrder.currencyPosition ?? activeBranch?.currencyposition ?? activeBranch?.currencyPosition ?? posPayload?.currencyposition ?? "left",
    orderNo: createdOrder.orderNo || createdOrder.orderno || body.orderNo || "104",
    invoiceNo: createdOrder.invoiceNo || createdOrder.invoiceno || "",
    kotNo:
      createdOrder.kotNo ||
      (createdOrder.kots?.length ? createdOrder.kots.map((k) => `#${k.kotNo}`).join(", ") : ""),
    customername: createdOrder.customername || body.customername || "",
    customerphone: phoneNumber || createdOrder.customerphone || body.phoneNumber || "",
    employeename: createdOrder.employeename || posPayload?.employeename || "",
    cashierName: createdOrder.cashierName || posPayload?.cashierName || "",
    paymentMethod,
    ordertype: orderTypeTabs.find((t) => t.id === selectedOrderTypeId)?.ordertypename || body.ordertype || "",
    items: (cartSnapshot || []).map((line) => ({
      name: line.itemname,
      quantity: line.quantity,
      price: line.price,
      pricingMode: line.pricingMode === "weight" ? "weight" : "fixed",
      weightUnit: line.weightUnit || "kg",
      scannedBarcode: line.scannedBarcode || "",
      scaleEmbeddedPrice: line.scaleEmbeddedPrice ?? null,
      addons: (line.addons || []).map((a) => ({ name: a.name, price: a.price })),
      specialInstructions: line.specialRequest,
    })),
    subtotal: billingSnapshot.subtotal,
    taxes: billingSnapshot.rows || [],
    additionalCharges: (billingSnapshot.beforeTaxCharges || []).concat(billingSnapshot.afterTaxCharges || []),
    discountAmount: createdOrder.discountAmount ?? billingSnapshot.discountAmount ?? 0,
    coupon: createdOrder.coupon ?? billingSnapshot.coupon ?? null,
    discount: billingSnapshot.discountAmount ?? 0,
    membershipDiscountAmount: createdOrder.membershipDiscountAmount ?? billingSnapshot.membershipDiscountAmount ?? 0,
    membership: createdOrder.membership ?? billingSnapshot.membership ?? null,
    loyaltyPointsDiscount: createdOrder.loyaltyPointsDiscount ?? billingSnapshot.loyaltyPointsDiscount ?? 0,
    loyalty: createdOrder.loyalty ?? null,
    roundoff: billingSnapshot.roundoff,
    grandTotal: billingSnapshot.grandTotal,
    linkedReservationId: createdOrder.linkedReservationId ?? null,
    reservationDepositApplied: Number(createdOrder.reservationDepositApplied || 0),
    balanceDue: createdOrder.balanceDue ?? null,
    giftCardPaidAmount: Number(createdOrder.giftCardPaidAmount ?? createdOrder.splitPaymentSummary?.giftCardPaidAmount ?? 0),
    walletPaidAmount: Number(createdOrder.walletPaidAmount ?? createdOrder.splitPaymentSummary?.walletPaidAmount ?? 0),
    remainingPaidAmount: createdOrder.remainingPaidAmount ?? createdOrder.splitPaymentSummary?.remainingPaidAmount ?? null,
    remainingPaymentMethod: createdOrder.remainingPaymentMethod ?? createdOrder.splitPaymentSummary?.remainingPaymentMethod ?? "",
    giftCardPayments: createdOrder.giftCardPayments || [],
    cashback: createdOrder.cashback || null,
    createdAt: createdOrder.createdAt || new Date().toISOString(),
    areatabledetails: createdOrder.areatabledetails?.length
      ? createdOrder.areatabledetails
      : (isDineInOrderType && effectiveTables.length > 0
        ? [{
          areaname: effectiveTables[0]?.areaname || "",
          tables: effectiveTables.map((t) => ({
            tableid: t.tableid ?? t.value,
            tableno: t.tableno ?? t.label,
          })),
        }]
        : []),
    tableNo: resolvedTableNo,
    tableno: resolvedTableNo,
  };

  return { branchInfo, receiptOrderData };
};

/** Builds live Customer Facing Display state payload. */
export const buildPosCfdTotals = (billingTaxComputation, posGiftCardPaid = 0, posRemainingDue = 0) => ({
  subtotal: billingTaxComputation.subtotal || 0,
  overallDiscount: billingTaxComputation.discountAmount || 0,
  couponCode: billingTaxComputation.coupon?.couponcode || "",
  couponDiscountType: billingTaxComputation.coupon?.discounttype || "",
  couponDiscountValue: Number(billingTaxComputation.coupon?.discountvalue || 0),
  membershipDiscount: billingTaxComputation.membershipDiscountAmount || 0,
  membershipAllowanceSavings: Number(billingTaxComputation.membership?.allowanceSavings || 0),
  membershipPlanDiscount: Number(
    billingTaxComputation.membership?.orderDiscount ??
    billingTaxComputation.membership?.discountamount ??
    0,
  ),
  membershipCode: billingTaxComputation.membership?.memberCode || "",
  membershipBadgeText: billingTaxComputation.membership?.badgeText || "",
  membershipPlanName: billingTaxComputation.membership?.planname || "",
  loyaltyDiscount: 0,
  loyaltyPointsRedeemed: 0,
  loyaltyEstimatedEarnPoints: billingTaxComputation.estimatedEarnPoints || 0,
  afterMembership:
    billingTaxComputation.remainingAfterMembership ??
    Math.max(0, (billingTaxComputation.subtotal || 0) - (billingTaxComputation.membershipDiscountAmount || 0)),
  netSubtotal:
    billingTaxComputation.netSubtotal ??
    Math.max(
      0,
      (billingTaxComputation.subtotal || 0) -
      (billingTaxComputation.membershipDiscountAmount || 0) -
      (billingTaxComputation.discountAmount || 0),
    ),
  beforeTaxCharges: (billingTaxComputation.beforeTaxCharges || []).map((c) => ({
    id: String(c.id || c.name),
    name: c.name,
    chargetype: c.chargetype,
    val: c.val,
    amount: c.amount || 0,
  })),
  taxBreakdown: (billingTaxComputation.rows || []).map((r) => ({
    taxid: String(r.taxid ?? r.taxname),
    taxname: r.taxname || r.name,
    taxrate: r.rate ?? r.taxrate,
    taxamount: r.taxAmount ?? r.amount ?? 0,
    isPct: r.isPct !== false,
  })),
  taxesTotal: billingTaxComputation.totalTax || 0,
  afterTaxCharges: (billingTaxComputation.afterTaxCharges || []).map((c) => ({
    id: String(c.id || c.name),
    name: c.name,
    chargetype: c.chargetype,
    val: c.val,
    amount: c.amount || 0,
  })),
  serviceCharges: (billingTaxComputation.beforeTaxCharges || [])
    .concat(billingTaxComputation.afterTaxCharges || [])
    .reduce((acc, c) => acc + (c.amount || 0), 0),
  roundoff: billingTaxComputation.roundoff || null,
  roundedAmount: billingTaxComputation.roundoff?.roundedAmount || 0,
  grandTotal: billingTaxComputation.grandTotal || 0,
  giftCardPaid: Number(posGiftCardPaid || 0),
  walletPaid: 0,
  remainingDue: Number(posRemainingDue || 0),
});
