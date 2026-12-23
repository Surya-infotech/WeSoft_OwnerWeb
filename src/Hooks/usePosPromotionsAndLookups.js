import { useCallback, useEffect, useMemo, useState } from "react";
import HandleUnauthorized from "../utils/HandleUnauthorized";
import { computePosBilling } from "../Components/Home/POS/posOrderHelpers";

/**
 * Manages POS coupons, memberships, customer guest insight lookup,
 * loyalty/cashback earn lookups, gift cards, deposit summaries, and full tax billing math.
 */
const usePosPromotionsAndLookups = ({
  ownerId,
  selectedBranch,
  isPublic,
  token,
  adminPanelBackendPath,
  posPayload,
  cartLines,
  cartSubtotal,
  selectedOrderTypeId,
  currentOrderTypeLabel,
  orderPhoneNumber,
  formatPrice,
  translations,
  logoutUser,
  navigate,
  isCouponEnabled,
  isMembershipEnabled,
  isCashbackEnabled,
  selectedSeatedParties,
}) => {
  const [posGuestSummary, setPosGuestSummary] = useState(null);
  const [guestSummaryLoading, setGuestSummaryLoading] = useState(false);

  // Coupon States
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponError, setCouponError] = useState("");
  const [couponValidating, setCouponValidating] = useState(false);
  const [couponDrawerOpen, setCouponDrawerOpen] = useState(false);

  // Membership States
  const [memberCodeInput, setMemberCodeInput] = useState("");
  const [appliedMembership, setAppliedMembership] = useState(null);
  const [memberLookupError, setMemberLookupError] = useState("");
  const [memberValidating, setMemberValidating] = useState(false);
  const [membershipRemovedByUser, setMembershipRemovedByUser] = useState(false);
  const [memberDrawerOpen, setMemberDrawerOpen] = useState(false);

  // Loyalty & Gift Card / Wallet States
  const [loyaltyLookup, setLoyaltyLookup] = useState(null);
  const [appliedGiftCards, setAppliedGiftCards] = useState([]);
  const [walletLookup, setWalletLookup] = useState(null);

  const resetPromotionsOnBranchChange = useCallback(() => {
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
    setCouponDrawerOpen(false);
    setAvailableCoupons([]);
    setAppliedMembership(null);
    setMemberCodeInput("");
    setMemberLookupError("");
    setMembershipRemovedByUser(false);
    setMemberDrawerOpen(false);
    setLoyaltyLookup(null);
    setAppliedGiftCards([]);
    setWalletLookup(null);
  }, []);

  const clearCartPromotions = useCallback(() => {
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
    setCouponDrawerOpen(false);
    setAppliedMembership(null);
    setMemberCodeInput("");
    setMemberLookupError("");
    setMembershipRemovedByUser(false);
    setMemberDrawerOpen(false);
    setAppliedGiftCards([]);
  }, []);

  useEffect(() => {
    if (cartLines.length === 0) {
      if (appliedCoupon) setAppliedCoupon(null);
      if (couponError) setCouponError("");
      setCouponDrawerOpen(false);
      if (appliedMembership) setAppliedMembership(null);
      if (memberLookupError) setMemberLookupError("");
      if (membershipRemovedByUser) setMembershipRemovedByUser(false);
      setMemberDrawerOpen(false);
      if (appliedGiftCards.length > 0) setAppliedGiftCards([]);
    }
  }, [cartLines.length]);

  const validatePosMembership = useCallback(
    async ({ codeOverride = null, phoneOverride = null, silent = false } = {}) => {
      if (!isMembershipEnabled || !ownerId || !selectedBranch || cartLines.length === 0) {
        return;
      }
      const code = String(codeOverride ?? appliedMembership?.membership?.memberCode ?? memberCodeInput ?? "").trim().toUpperCase();
      const phone = String(phoneOverride ?? orderPhoneNumber ?? "").trim();
      const phoneDigits = phone.replace(/\D/g, "");
      if (!code && phoneDigits.length < 6) {
        if (!silent) setMemberLookupError(translations.entermembercode);
        return;
      }

      if (!silent) {
        setMemberValidating(true);
        setMemberLookupError("");
      }
      try {
        const url = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosValidateMembership/${ownerId}/${selectedBranch}`
          : `${adminPanelBackendPath}/Owner/Home/PosValidateMembership/${ownerId}/${selectedBranch}`;
        const res = await fetch(url, {
          method: "POST",
          headers: isPublic
            ? { "Content-Type": "application/json" }
            : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
          body: JSON.stringify({
            memberCode: code,
            phone,
            ordertype: currentOrderTypeLabel,
            channel: "pos",
            subtotalprice: cartSubtotal,
            items: cartLines.map((l) => ({
              itemid: Number(l.itemid ?? l.itemId),
              itemname: l.itemname || l.name || "",
              price: Number(l.itemprice ?? l.price ?? 0),
              qty: Number(l.quantity) || 1,
            })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.valid && data?.membership) {
          setAppliedMembership({
            membership: data.membership,
            membershipDiscountAmount: Number(data.membershipDiscountAmount || 0),
            allowanceSavings: Number(data.allowanceSavings || 0),
            allowCouponStacking: Boolean(data.allowCouponStacking),
            totalSavings: Number(data.totalSavings || data.membershipDiscountAmount || 0),
          });
          setMembershipRemovedByUser(false);
          setMemberLookupError("");
          if (data.membership.memberCode) {
            setMemberCodeInput(data.membership.memberCode);
          }
          if (!silent) {
            setMemberDrawerOpen(false);
          }
        } else if (!silent) {
          setMemberLookupError(data?.message || translations.membernotfound);
        } else if (appliedMembership) {
          setAppliedMembership(null);
        }
      } catch {
        if (!silent) setMemberLookupError(translations.servererror);
      } finally {
        if (!silent) setMemberValidating(false);
      }
    },
    [
      isMembershipEnabled,
      ownerId,
      selectedBranch,
      cartLines,
      appliedMembership,
      memberCodeInput,
      orderPhoneNumber,
      isPublic,
      adminPanelBackendPath,
      token,
      currentOrderTypeLabel,
      cartSubtotal,
      translations,
    ],
  );

  const openMemberModal = useCallback(() => {
    setMemberLookupError("");
    setMemberDrawerOpen(true);
  }, []);

  const closeMemberModal = useCallback(() => {
    setMemberDrawerOpen(false);
    setMemberLookupError("");
  }, []);

  const handleApplyMembershipInput = useCallback(() => {
    const raw = String(memberCodeInput || "").trim();
    if (!raw) {
      setMemberLookupError(translations.entermembercode);
      return;
    }
    const digitsOnly = raw.replace(/\D/g, "");
    const hasLetters = /[a-zA-Z]/.test(raw);
    if (!hasLetters && digitsOnly.length >= 6) {
      validatePosMembership({ codeOverride: "", phoneOverride: raw });
    } else {
      validatePosMembership({ codeOverride: raw });
    }
  }, [memberCodeInput, translations, validatePosMembership]);

  useEffect(() => {
    if (!isMembershipEnabled || membershipRemovedByUser || cartLines.length === 0) return;
    const phoneDigits = String(orderPhoneNumber || "").replace(/\D/g, "");
    const activeCode = appliedMembership?.membership?.memberCode || "";
    if (!activeCode && phoneDigits.length < 6) return;

    const timer = setTimeout(() => {
      validatePosMembership({ codeOverride: activeCode, phoneOverride: orderPhoneNumber, silent: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [isMembershipEnabled, membershipRemovedByUser, cartLines.length, cartSubtotal, currentOrderTypeLabel, orderPhoneNumber, appliedMembership?.membership?.memberCode]);

  useEffect(() => {
    const phoneStr = String(orderPhoneNumber || "").trim();
    const digits = phoneStr.replace(/\D/g, "");
    if (isPublic || !ownerId || !selectedBranch || selectedOrderTypeId === "quick" || digits.length < 6) {
      setPosGuestSummary(null);
      setGuestSummaryLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setGuestSummaryLoading(true);
      try {
        const endpoint = `${adminPanelBackendPath}/Owner/Home/PosGuestSummary/${ownerId}/${selectedBranch}`;
        const url = `${endpoint}?phone=${encodeURIComponent(phoneStr)}`;
        const res = await fetch(url, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled) {
          setPosGuestSummary(res.ok ? (data?.guestSummary || null) : null);
        }
      } catch {
        if (!cancelled) setPosGuestSummary(null);
      } finally {
        if (!cancelled) setGuestSummaryLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [orderPhoneNumber, ownerId, selectedBranch, selectedOrderTypeId, isPublic, adminPanelBackendPath, token]);

  const fetchCustomerRewardsLookup = useCallback(
    async (phoneOverride = null) => {
      if (!ownerId || !selectedBranch) return null;
      const phoneStr = String(phoneOverride ?? orderPhoneNumber ?? "").trim();
      try {
        const endpoint = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosLookupCustomerRewards/${ownerId}/${selectedBranch}`
          : `${adminPanelBackendPath}/Owner/Home/LookupCustomerRewards/${ownerId}/${selectedBranch}`;
        const params = new URLSearchParams();
        if (phoneStr) params.set("phone", phoneStr);
        if (currentOrderTypeLabel) params.set("ordertype", currentOrderTypeLabel);
        const res = await fetch(`${endpoint}?${params.toString()}`, {
          method: "GET",
          headers: isPublic
            ? { "Content-Type": "application/json" }
            : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          setLoyaltyLookup(data);
          return data;
        }
      } catch {
        // ignore loyalty lookup failures on offline/unconfigured branch
      }
      return null;
    },
    [ownerId, selectedBranch, orderPhoneNumber, currentOrderTypeLabel, isPublic, adminPanelBackendPath, token],
  );

  useEffect(() => {
    if (!ownerId || !selectedBranch) {
      setLoyaltyLookup(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!cancelled) await fetchCustomerRewardsLookup();
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fetchCustomerRewardsLookup, ownerId, selectedBranch]);

  useEffect(() => {
    if (!appliedCoupon) return;
    const matchedAvail = availableCoupons.find(
      (c) => String(c.couponcode || "").toUpperCase() === String(appliedCoupon.couponcode || "").toUpperCase(),
    );
    const minReq = Number(appliedCoupon.minorderamount || matchedAvail?.minorderamount || 0);
    if (minReq > 0 && cartSubtotal < minReq) {
      setAppliedCoupon(null);
      setCouponCodeInput("");
      setCouponError(translations.couponminorderrequired.replace("{amount}", formatPrice(minReq)));
      return;
    }
    const allowedOrderTypes =
      Array.isArray(appliedCoupon.ordertypes) && appliedCoupon.ordertypes.length > 0
        ? appliedCoupon.ordertypes
        : (Array.isArray(matchedAvail?.ordertypes) ? matchedAvail.ordertypes : []);
    if (allowedOrderTypes.length > 0 && currentOrderTypeLabel) {
      const norm = (v) => String(v || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
      const ok = allowedOrderTypes.some((ot) => norm(ot) === norm(currentOrderTypeLabel));
      if (!ok) {
        setAppliedCoupon(null);
        setCouponCodeInput("");
        setCouponError(translations.couponordertypeinvalid);
        return;
      }
    }
    if (matchedAvail && matchedAvail.isEligible === false) {
      setAppliedCoupon(null);
      setCouponCodeInput("");
      setCouponError(matchedAvail.ineligibleReason || translations.couponminordernotmet);
    }
  }, [cartSubtotal, currentOrderTypeLabel, appliedCoupon, availableCoupons, formatPrice, translations]);

  useEffect(() => {
    if (!isCouponEnabled || !ownerId || !selectedBranch || cartLines.length === 0) {
      setAvailableCoupons([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          ordertype: currentOrderTypeLabel || "",
          subtotalprice: String(cartSubtotal),
          phone: orderPhoneNumber || "",
          channel: "pos",
        });
        const url = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetAvailableCoupons/${ownerId}/${selectedBranch}?${params.toString()}`
          : `${adminPanelBackendPath}/Owner/Home/PosGetAvailableCoupons/${ownerId}/${selectedBranch}?${params.toString()}`;
        const headers = isPublic
          ? { "Content-Type": "application/json" }
          : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

        const res = await fetch(url, { method: "GET", headers });
        const data = await res.json();
        if (!cancelled && res.ok) {
          setAvailableCoupons(Array.isArray(data?.coupons) ? data.coupons : []);
        }
      } catch {
        /* ignore background coupon list error */
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isCouponEnabled, isPublic, adminPanelBackendPath, ownerId, selectedBranch, token, cartLines.length, cartSubtotal, currentOrderTypeLabel, orderPhoneNumber]);

  const estimateCouponSaving = useCallback(
    (coupon) => {
      if (!coupon || cartSubtotal <= 0) return 0;
      const dType = String(coupon.discounttype || "").toLowerCase();
      const dVal = Number(coupon.discountvalue) || 0;
      if (!dType || dVal <= 0) return 0;
      let raw = dType === "percentage" ? (cartSubtotal * dVal) / 100 : dVal;
      const cap = dType === "percentage" ? (Number(coupon.maxdiscountamount) || 0) : 0;
      if (cap > 0) raw = Math.min(raw, cap);
      return Number(Math.min(cartSubtotal, Math.max(0, raw)).toFixed(2));
    },
    [cartSubtotal],
  );

  const { eligibleCoupons, ineligibleCoupons } = useMemo(() => {
    const eligible = [];
    const ineligible = [];
    for (const c of availableCoupons) {
      if (c?.isEligible) eligible.push(c);
      else ineligible.push(c);
    }
    eligible.sort((a, b) => estimateCouponSaving(b) - estimateCouponSaving(a));
    ineligible.sort((a, b) => {
      const aMin = Number(a.minorderamount) || 0;
      const bMin = Number(b.minorderamount) || 0;
      const aGap = aMin > cartSubtotal ? aMin - cartSubtotal : Number.POSITIVE_INFINITY;
      const bGap = bMin > cartSubtotal ? bMin - cartSubtotal : Number.POSITIVE_INFINITY;
      return aGap - bGap;
    });
    return { eligibleCoupons: eligible, ineligibleCoupons: ineligible };
  }, [availableCoupons, cartSubtotal, estimateCouponSaving]);

  const billingTaxComputation = useMemo(
    () =>
      computePosBilling({
        cartLines,
        cartSubtotal,
        posPayload,
        selectedOrderTypeId,
        appliedCoupon,
        appliedMembership,
        membershipRemovedByUser,
        loyaltyLookup,
        orderPhoneNumber,
      }),
    [cartLines, cartSubtotal, posPayload, selectedOrderTypeId, appliedCoupon, appliedMembership, membershipRemovedByUser, loyaltyLookup, orderPhoneNumber],
  );

  const posDepositSummary = useMemo(() => {
    const paidRes = (selectedSeatedParties || []).find(
      (sr) => sr?.deposit?.required && sr?.deposit?.status === "paid" && Number(sr?.deposit?.amount) > 0,
    );
    if (!paidRes) return null;
    const paidAmount = Number(paidRes.deposit.amount || 0);
    const grossTotal = Number(cartLines.length === 0 ? 0 : billingTaxComputation.grandTotal || 0);
    const appliedAmount = Number(Math.min(paidAmount, grossTotal).toFixed(2));
    const balanceDue = Number(Math.max(0, grossTotal - appliedAmount).toFixed(2));
    const excessAmount = Number(Math.max(0, paidAmount - grossTotal).toFixed(2));
    const ifDepositExceedsBill = posPayload?.reservationSettings?.ifDepositExceedsBill || "no_refund";
    return {
      reservationId: paidRes.reservationid,
      paidAmount,
      appliedAmount,
      balanceDue,
      excessAmount,
      ifDepositExceedsBill,
      requiresExcessRefund: excessAmount > 0 && ifDepositExceedsBill === "refund_difference",
    };
  }, [selectedSeatedParties, cartLines.length, billingTaxComputation.grandTotal, posPayload?.reservationSettings?.ifDepositExceedsBill]);

  const fetchCustomerWalletLookup = useCallback(
    async (phoneOverride = null) => {
      if (!isCashbackEnabled || !ownerId || !selectedBranch) {
        setWalletLookup(null);
        return null;
      }
      const phoneStr = String(phoneOverride ?? orderPhoneNumber ?? "").trim();
      try {
        const endpoint = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosLookupCustomerWallet/${ownerId}/${selectedBranch}`
          : `${adminPanelBackendPath}/Owner/Home/LookupCustomerWallet/${ownerId}/${selectedBranch}`;
        const params = new URLSearchParams();
        if (phoneStr) params.set("phone", phoneStr);
        if (currentOrderTypeLabel) params.set("ordertype", currentOrderTypeLabel);
        const orderAmt = billingTaxComputation?.grandTotal || 0;
        if (orderAmt > 0) params.set("orderAmount", String(orderAmt));
        if (billingTaxComputation?.discountAmount > 0) params.set("hasCoupon", "true");
        if (billingTaxComputation?.membershipDiscountAmount > 0) params.set("hasMembership", "true");
        if (billingTaxComputation?.loyaltyPointsDiscount > 0) params.set("hasLoyaltyPoints", "true");
        const res = await fetch(`${endpoint}?${params.toString()}`, {
          method: "GET",
          headers: isPublic
            ? { "Content-Type": "application/json" }
            : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          setWalletLookup(data);
          return data;
        }
      } catch {
        // ignore wallet lookup failures
      }
      return null;
    },
    [
      isCashbackEnabled,
      ownerId,
      selectedBranch,
      orderPhoneNumber,
      currentOrderTypeLabel,
      billingTaxComputation?.grandTotal,
      billingTaxComputation?.discountAmount,
      billingTaxComputation?.membershipDiscountAmount,
      billingTaxComputation?.loyaltyPointsDiscount,
      isPublic,
      adminPanelBackendPath,
      token,
    ],
  );

  useEffect(() => {
    if (!isCashbackEnabled || !ownerId || !selectedBranch) {
      setWalletLookup(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!cancelled) await fetchCustomerWalletLookup();
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fetchCustomerWalletLookup, isCashbackEnabled, ownerId, selectedBranch]);

  const posGrossDueAfterDeposit = posDepositSummary
    ? Number(posDepositSummary.balanceDue || 0)
    : Number(billingTaxComputation.grandTotal || 0);
  const posGiftCardPaid = Math.min(
    posGrossDueAfterDeposit,
    appliedGiftCards.reduce((sum, c) => sum + Math.max(0, Number(c.amount || 0)), 0),
  );
  const posRemainingDue = Math.max(0, Math.round((posGrossDueAfterDeposit - posGiftCardPaid) * 100) / 100);

  const handleApplyCoupon = useCallback(async (codeOverride = null) => {
    if (billingTaxComputation.couponBlockedByMembership) {
      setCouponError(translations.couponblockedbymembership);
      return;
    }
    if (billingTaxComputation.couponCoveredByZeroRemaining) {
      setCouponError(translations.couponnotneededzerototal);
      return;
    }
    const codeToTry = String(codeOverride ?? couponCodeInput ?? "").trim().toUpperCase();
    if (!codeToTry) {
      setCouponError(translations.entercouponcode);
      return;
    }
    if (!ownerId || !selectedBranch) return;
    setCouponValidating(true);
    setCouponError("");
    try {
      const url = isPublic
        ? `${adminPanelBackendPath}/Owner/Home/PublicPosValidateCoupon/${ownerId}/${selectedBranch}`
        : `${adminPanelBackendPath}/Owner/Home/PosValidateCoupon/${ownerId}/${selectedBranch}`;
      const headers = isPublic
        ? { "Content-Type": "application/json" }
        : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          couponcode: codeToTry,
          ordertype: currentOrderTypeLabel || "",
          subtotalprice: cartSubtotal,
          phone: orderPhoneNumber || "",
          channel: "pos",
        }),
      });
      const data = await res.json();
      if (!isPublic && HandleUnauthorized(data, logoutUser, navigate)) return;
      if (res.ok && data?.valid && data?.coupon) {
        const matchedAvail = availableCoupons.find((c) => c.couponcode === data.coupon.couponcode);
        setAppliedCoupon({
          ...data.coupon,
          minorderamount: Number(data.coupon.minorderamount ?? matchedAvail?.minorderamount ?? 0),
          ordertypes:
            Array.isArray(data.coupon.ordertypes) && data.coupon.ordertypes.length > 0
              ? data.coupon.ordertypes
              : (matchedAvail?.ordertypes ?? []),
        });
        setCouponCodeInput(data.coupon.couponcode || codeToTry);
        setCouponDrawerOpen(false);
        setCouponError("");
      } else {
        setCouponError(data?.message || translations.invalidcouponcode);
      }
    } catch {
      setCouponError(translations.servererror);
    } finally {
      setCouponValidating(false);
    }
  }, [couponCodeInput, ownerId, selectedBranch, isPublic, adminPanelBackendPath, token, currentOrderTypeLabel, cartSubtotal, orderPhoneNumber, logoutUser, navigate, availableCoupons, translations, billingTaxComputation.couponBlockedByMembership, billingTaxComputation.couponCoveredByZeroRemaining]);

  const handleRemoveCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
  }, []);

  const openCouponModal = useCallback(() => {
    if (billingTaxComputation.couponBlockedByMembership || billingTaxComputation.couponCoveredByZeroRemaining) {
      return;
    }
    setCouponError("");
    if (!appliedCoupon) {
      setCouponCodeInput("");
    }
    setCouponDrawerOpen(true);
  }, [appliedCoupon, billingTaxComputation.couponBlockedByMembership, billingTaxComputation.couponCoveredByZeroRemaining]);

  const closeCouponModal = useCallback(() => {
    setCouponDrawerOpen(false);
    setCouponError("");
  }, []);

  return {
    posGuestSummary,
    setPosGuestSummary,
    guestSummaryLoading,
    couponCodeInput,
    setCouponCodeInput,
    appliedCoupon,
    availableCoupons,
    couponError,
    setCouponError,
    couponValidating,
    couponDrawerOpen,
    memberCodeInput,
    setMemberCodeInput,
    appliedMembership,
    setAppliedMembership,
    memberLookupError,
    setMemberLookupError,
    memberValidating,
    membershipRemovedByUser,
    setMembershipRemovedByUser,
    memberDrawerOpen,
    setMemberDrawerOpen,
    loyaltyLookup,
    appliedGiftCards,
    setAppliedGiftCards,
    walletLookup,
    openMemberModal,
    closeMemberModal,
    handleApplyMembershipInput,
    eligibleCoupons,
    ineligibleCoupons,
    estimateCouponSaving,
    handleApplyCoupon,
    handleRemoveCoupon,
    openCouponModal,
    closeCouponModal,
    billingTaxComputation,
    posDepositSummary,
    posGrossDueAfterDeposit,
    posGiftCardPaid,
    posRemainingDue,
    resetPromotionsOnBranchChange,
    clearCartPromotions,
  };
};

export default usePosPromotionsAndLookups;
