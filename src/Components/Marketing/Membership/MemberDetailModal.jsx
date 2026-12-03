import LocationOnIcon from "@mui/icons-material/LocationOn";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import StorefrontIcon from "@mui/icons-material/Storefront";
import Skeleton from "@mui/material/Skeleton";
import QRCodeStyling from "qr-code-styling";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { formatPhoneNumberIntl } from "react-phone-number-input";
import { useLanguage } from "../../../Context/useLanguage";
import {
    formatAllowancePeriod,
    formatPlanMoney,
} from "../../../utils/membershipFormUtils";
import MembershipPlanIcon from "./MembershipPlanIcon";
import "../../../Scss/Pages/Custom/deletemodal.scss";

const CHANNEL_LABELS = {
    pos: "POS",
    website: "Website",
    user_app: "User App",
    employee_app: "Employee App",
    owner_panel: "Owner Panel",
    auto_tier: "Auto Tier",
};

const PROVIDER_LABELS = {
    stripe: "Stripe",
    razorpay: "Razorpay",
    paypal: "PayPal",
    cash: "Cash",
    pos_terminal: "POS Terminal",
    free: "Free",
};

const DETAIL_TABS = [
    { key: "overview", labelKey: "overviewandpass" },
    { key: "payments", labelKey: "paymenthistory", hasCount: true },
    { key: "redemptions", labelKey: "ordersavingslog", hasCount: true },
];

const renderMemberSkeleton = () => (
    <Fragment key="member-skeleton">
        <div key="skeleton-hero" className="detail-hero-card">
            <div className="detail-hero-info">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <Skeleton animation="wave" variant="rounded" width={92} height={26} sx={{ borderRadius: "6px" }} />
                    <Skeleton animation="wave" variant="rounded" width={88} height={26} sx={{ borderRadius: "20px" }} />
                    <Skeleton animation="wave" variant="rounded" width={78} height={26} sx={{ borderRadius: "20px" }} />
                </div>
                <Skeleton animation="wave" variant="text" width={190} height={28} />
                <Skeleton animation="wave" variant="text" width={250} height={18} />
            </div>
            <div key="skeleton-qr" className="pass-qr-wrap">
                <Skeleton animation="wave" variant="rounded" width={82} height={82} sx={{ borderRadius: "6px" }} />
            </div>
        </div>

        <div className="member-modal-tabs">
            <Skeleton animation="wave" variant="rounded" width={128} height={34} sx={{ borderRadius: "10px" }} />
            <Skeleton animation="wave" variant="rounded" width={144} height={34} sx={{ borderRadius: "10px" }} />
            <Skeleton animation="wave" variant="rounded" width={156} height={34} sx={{ borderRadius: "10px" }} />
        </div>

        <div className="member-kpi-strip">
            {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="member-kpi-box">
                    <Skeleton animation="wave" variant="text" width="55%" height={14} />
                    <Skeleton animation="wave" variant="text" width="75%" height={22} />
                </div>
            ))}
        </div>

        <div className="detail-section-card">
            <div className="detail-section-head">
                <Skeleton animation="wave" variant="text" width={175} height={22} />
            </div>
            <div className="detail-grid detail-grid-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="detail-item">
                        <Skeleton animation="wave" variant="text" width="48%" height={14} />
                        <Skeleton animation="wave" variant="text" width="76%" height={19} />
                    </div>
                ))}
            </div>
        </div>

        <div className="detail-section-card">
            <div className="detail-section-head">
                <Skeleton animation="wave" variant="text" width={210} height={22} />
                <Skeleton animation="wave" variant="rounded" width={105} height={24} sx={{ borderRadius: "999px" }} />
            </div>
            <div className="detail-grid detail-grid-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="detail-item">
                        <Skeleton animation="wave" variant="text" width="52%" height={14} />
                        <Skeleton animation="wave" variant="text" width="70%" height={19} />
                    </div>
                ))}
            </div>
        </div>
    </Fragment>
);

const formatDisplayPhone = (rawPhone) => {
    const trimmed = String(rawPhone || "").trim();
    if (!trimmed) return "-";
    const digits = trimmed.replace(/\D/g, "");
    const e164Candidate = trimmed.startsWith("+") ? trimmed : digits ? `+${digits}` : "";
    return (e164Candidate && formatPhoneNumberIntl(e164Candidate)) || trimmed;
};

const formatChannelLabel = (channel) => {
    const key = String(channel || "").trim().toLowerCase();
    return CHANNEL_LABELS[key] || (key ? key.replace(/_/g, " ") : "-");
};

const formatProviderLabel = (provider) => {
    const key = String(provider || "").trim().toLowerCase();
    return PROVIDER_LABELS[key] || (key ? key.replace(/_/g, " ") : "-");
};

const formatPaymentMethod = (paymentMethod, provider) => {
    const methodLabel = String(paymentMethod || "").trim() || "-";
    const cleanProvider = String(provider || "").trim();
    if (!cleanProvider || cleanProvider.toLowerCase() === methodLabel.toLowerCase()) {
        return methodLabel;
    }
    return `${methodLabel} · ${formatProviderLabel(cleanProvider)}`;
};

const resolveAllowancesDisplay = (member) => {
    if (Array.isArray(member?.remainingAllowances) && member.remainingAllowances.length > 0) {
        return member.remainingAllowances;
    }
    const allowancesList = Array.isArray(member?.itemAllowances) ? member.itemAllowances : [];
    const usageList = Array.isArray(member?.allowanceUsage) ? member.allowanceUsage : [];
    const bucketRemainingToAllocate = new Map();

    return allowancesList.map((allowance) => {
        const itemId = Number(allowance.itemid);
        const period = String(allowance.period || "monthly").toLowerCase();
        const maxQty = Math.max(1, Number(allowance.maxQtyPerPeriod || 1));

        if (period === "per_visit") {
            return { ...allowance, maxQtyPerPeriod: maxQty, usedQty: 0, remainingQty: maxQty };
        }

        const bucketKey = `${itemId}::${period}`;
        if (!bucketRemainingToAllocate.has(bucketKey)) {
            const matchingPeriodRows = usageList.filter((u) => {
                if (Number(u.itemid) !== itemId) return false;
                const pk = String(u.periodKey || "").toLowerCase();
                if (period === "weekly") return pk.includes("-w");
                if (period === "daily") return /^\d{4}-\d{2}-\d{2}$/.test(pk);
                if (period === "monthly") return /^\d{4}-\d{2}$/.test(pk);
                return true;
            });
            // Prefer the most recent periodKey when multiple period snapshots exist
            let bestUsed = 0;
            if (matchingPeriodRows.length > 0) {
                const latestKey = matchingPeriodRows
                    .map((u) => String(u.periodKey || ""))
                    .sort()
                    .pop();
                bestUsed = matchingPeriodRows
                    .filter((u) => String(u.periodKey || "") === latestKey)
                    .reduce((m, u) => Math.max(m, Math.max(0, Number(u?.usedQty || 0))), 0);
            }
            bucketRemainingToAllocate.set(bucketKey, bestUsed);
        }

        const available = bucketRemainingToAllocate.get(bucketKey) || 0;
        const usedQty = Math.min(maxQty, available);
        bucketRemainingToAllocate.set(bucketKey, Math.max(0, available - usedQty));

        return {
            ...allowance,
            maxQtyPerPeriod: maxQty,
            usedQty,
            remainingQty: Math.max(0, maxQty - usedQty),
        };
    });
};

const MemberDetailModal = ({
    open,
    onClose,
    memberId,
    ownerId,
    token,
    backendUrl,
    branches = [],
    currencySymbol = "$",
    canEditMember = true,
    onOpenPayQr,
}) => {
    const { translations } = useLanguage();
    const qrRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [member, setMember] = useState(null);
    const [error, setError] = useState("");
    const [detailTab, setDetailTab] = useState("overview");

    const branchMap = useMemo(
        () => new Map((branches || []).map((b) => [Number(b.branchid), b.branchname])),
        [branches]
    );

    useEffect(() => {
        if (!open) {
            setMember(null);
            setError("");
            setLoading(false);
            return;
        }
        if (!memberId || !ownerId || !token) return;
        let cancelled = false;
        setDetailTab("overview");
        setMember(null);

        const fetchDetails = async () => {
            setLoading(true);
            setError("");
            try {
                const res = await fetch(
                    `${backendUrl}/Owner/Marketing/GetMemberDetails/${ownerId}/${memberId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "x-user": "admin",
                        },
                    }
                );
                const data = await res.json().catch(() => ({}));
                if (!cancelled) {
                    if (!res.ok) {
                        setError(data.message || translations.servererror);
                    } else {
                        setMember(data.member || null);
                    }
                }
            } catch {
                if (!cancelled) setError(translations.servererror);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchDetails();
        return () => {
            cancelled = true;
        };
    }, [open, memberId, ownerId, token, backendUrl, translations.servererror]);

    useEffect(() => {
        if (!open || loading || !member?.memberCode || !qrRef.current) return;
        const qrContainer = qrRef.current;
        qrContainer.innerHTML = "";
        const qr = new QRCodeStyling({
            width: 82,
            height: 82,
            data: member.memberCode,
            dotsOptions: { color: "#0f172a", type: "square" },
            backgroundOptions: { color: "#ffffff" },
        });
        qr.append(qrContainer);
        return () => {
            qrContainer.innerHTML = "";
        };
    }, [open, loading, member?.memberCode]);

    if (!open) return null;

    const snap = member?.planSnapshot || member || {};
    const fmt = (val, overrides = {}) =>
        formatPlanMoney(val, snap, branches, currencySymbol, overrides);
    const benefits = member?.benefits || snap?.benefits || {};
    const isPaid = (member?.planType || snap?.planType || "paid") === "paid";

    const eligibleBranchNames =
        member?.planLevel === "branch"
            ? (Array.isArray(member.eligibleBranches) && member.eligibleBranches.length > 0
                ? member.eligibleBranches.map((b) => b.branchname || branchMap.get(Number(b.branchid)) || `#${b.branchid}`)
                : Array.isArray(member.branchids) && member.branchids.length > 0
                    ? member.branchids.map((id) => branchMap.get(Number(id)) || `#${id}`)
                    : [])
            : [];

    const memberCurrency = String(snap?.currency || "").trim().toUpperCase();
    const businessMatchingCurrencyBranches = (branches || [])
        .filter((b) => {
            if (member?.businessid != null && Number(b.businessid) !== Number(member.businessid)) return false;
            const bCur = String(b.currency || "").trim().toUpperCase();
            return !memberCurrency || !bCur || bCur === memberCurrency;
        })
        .map((b) => b.branchname)
        .filter(Boolean);

    const eligibleBranchesList =
        member?.planLevel === "branch"
            ? (eligibleBranchNames.length > 0 ? eligibleBranchNames : ["-"])
            : businessMatchingCurrencyBranches.length > 0
                ? businessMatchingCurrencyBranches
                : [memberCurrency ? `All ${memberCurrency} Branches` : translations.allbranches ];

    const orderTypesDisplay =
        Array.isArray(member?.ordertypes) && member.ordertypes.length > 0
            ? member.ordertypes.join(", ")
            : translations.all ;

    const discountDisplay =
        benefits.discountType === "percentage"
            ? `${Number(benefits.discountValue || 0)}%`
            : benefits.discountType === "fixed"
                ? fmt(benefits.discountValue || 0)
                : translations.none ;

    const planTypeDisplay =
        (member?.planType || "paid") === "paid"
            ? translations.paidplan 
            : member.planType === "tier_spend"
                ? `${translations.spendtier } (${fmt(member.minSpend || 0)}+)`
                : `${translations.visittier } (${member.minOrders || 0}+ Visits)`;

    const paymentHistory = Array.isArray(member?.paymentHistory) ? member.paymentHistory : [];
    const redemptionLogs = Array.isArray(member?.redemptionLogs) ? member.redemptionLogs : [];
    const taxesList = Array.isArray(member?.taxes) ? member.taxes : [];
    const allowancesList = resolveAllowancesDisplay(member);

    return (
        <div className="modal fade show membership-detail-modal" tabIndex="-1" onClick={onClose}>
            <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="modal-header">
                        <h5 className="modal-title">{translations.memberdetails }</h5>
                        <button
                            type="button"
                            className="btn-close closebtn"
                            onClick={onClose}
                            aria-label={translations.close}
                        />
                    </div>

                    <div className="modal-body membership-modal-body">
                        {error ? (
                            <div className="alert alert-danger" style={{ fontSize: "13px", marginBottom: 0 }}>
                                {error}
                            </div>
                        ) : null}

                        {loading ? (
                            renderMemberSkeleton()
                        ) : member ? (
                            <Fragment key={`member-view-${member._id || member.memberCode}`}>
                                {/* Pass Hero Header + QR */}
                                <div className="detail-hero-card">
                                    <div className="detail-hero-info">
                                        <div className="d-flex align-items-center gap-2 flex-wrap">
                                            <span className="member-code-pill">{member.memberCode}</span>
                                            <span
                                                className="plan-badge-pill"
                                                style={{ backgroundColor: member.badgeColor || snap.badgeColor || "#0d9488" }}
                                            >
                                                <MembershipPlanIcon icon={member.icon || snap.icon} fontSize="inherit" />
                                                {member.badgeText || snap.badgeText || "VIP"}
                                            </span>
                                            <span className={`member-status-pill status-${member.status}`}>
                                                {String(member.status || "").replace(/_/g, " ")}
                                            </span>
                                        </div>
                                        <h4 className="detail-member-name">{member.customername || "-"}</h4>
                                        <p className="detail-hero-sub">
                                            <strong>{member.planname || snap.planname || "-"}</strong>
                                            {member.businessname ? ` · ${member.businessname}` : ""}
                                        </p>
                                        {member.tagline ? (
                                            <p className="detail-hero-tagline">{member.tagline}</p>
                                        ) : null}
                                    </div>
                                    <div key={`live-qr-${member._id || member.memberCode}`} className="pass-qr-wrap" ref={qrRef} />
                                </div>

                                {/* Modal Tabs */}
                                <div className="member-modal-tabs">
                                    {DETAIL_TABS.map((t) => {
                                        const count =
                                            t.key === "payments"
                                                ? paymentHistory.length
                                                : t.key === "redemptions"
                                                    ? redemptionLogs.length
                                                    : null;
                                        return (
                                            <button
                                                key={t.key}
                                                type="button"
                                                className={`member-modal-tab ${detailTab === t.key ? "is-active" : ""}`}
                                                onClick={() => setDetailTab(t.key)}
                                            >
                                                {translations[t.labelKey]}
                                                {t.hasCount ? ` (${count})` : ""}
                                            </button>
                                        );
                                    })}
                                </div>

                                {detailTab === "overview" ? (
                                    <>
                                        {/* Key Pass Metrics Strip */}
                                        <div className="member-kpi-strip">
                                            <div className="member-kpi-box">
                                                <span className="kpi-label">{translations.startdate }</span>
                                                <span className="kpi-value">{member.startDateFormatted || member.startDate || "-"}</span>
                                            </div>
                                            <div className="member-kpi-box">
                                                <span className="kpi-label">{translations.expirydate }</span>
                                                <span className="kpi-value">
                                                    {member.endDate ? (member.endDateFormatted || member.endDate) : translations.lifetime }
                                                </span>
                                            </div>
                                            <div className="member-kpi-box">
                                                <span className="kpi-label">{translations.memberorders }</span>
                                                <span className="kpi-value">{member.memberOrdersCount || 0}</span>
                                            </div>
                                            <div className="member-kpi-box">
                                                <span className="kpi-label">{translations.lifetimesavings }</span>
                                                <span className="kpi-value highlight">{fmt(member.totalSavedAmount || 0)}</span>
                                            </div>
                                        </div>

                                        {/* Customer & Enrollment Info */}
                                        <div className="detail-section-card">
                                            <div className="detail-section-head">
                                                <h6 className="detail-section-title">
                                                    {translations.customerdetails }
                                                </h6>
                                            </div>
                                            <div className="detail-grid detail-grid-3">
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.phonenumber }</span>
                                                    <span className="detail-value">{formatDisplayPhone(member.customerphone)}</span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.email }</span>
                                                    <span className="detail-value">{member.customeremail || "-"}</span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.branch }</span>
                                                    <span className="detail-value">{member.branchname || "-"}</span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.enrollmentchannel }</span>
                                                    <span className="detail-value">{formatChannelLabel(member.enrollmentChannel)}</span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.paymentgateway }</span>
                                                    <span className="detail-value">{formatProviderLabel(member.gatewayProvider)}</span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.createdat }</span>
                                                    <span className="detail-value">{member.createdAtFormatted || member.createdAt || "-"}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Plan Terms, Pricing, Taxes & Benefits */}
                                        <div className="detail-section-card">
                                            <div className="detail-section-head">
                                                <h6 className="detail-section-title">
                                                    {translations.membershipplandetails }
                                                </h6>
                                                <span className={`coupon-scope-badge ${member.planLevel === "branch" ? "branch" : "business"}`}>
                                                    {member.planLevel === "branch" ? <LocationOnIcon /> : <StorefrontIcon />}
                                                    <span>
                                                        {member.planLevel === "branch"
                                                            ? translations.branchlevel 
                                                            : translations.businesslevel }
                                                    </span>
                                                </span>
                                            </div>

                                            <div className="detail-grid detail-grid-3">
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.plantype }</span>
                                                    <span className="detail-value">{planTypeDisplay}</span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.Price }</span>
                                                    <span className="detail-value discount-value-highlight">
                                                        {isPaid ? fmt(member.price || 0) : translations.free }
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">
                                                        {isPaid ? translations.signupfee  : translations.lookbackdays }
                                                    </span>
                                                    <span className="detail-value">
                                                        {isPaid
                                                            ? (Number(member.signupFee || 0) > 0 ? fmt(member.signupFee) : "-")
                                                            : (Number(member.lookbackDays || 0) > 0
                                                                ? `${member.lookbackDays} Days`
                                                                : translations.lifetime )}
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.billingcycle }</span>
                                                    <span className="detail-value" style={{ textTransform: "capitalize" }}>
                                                        {isPaid
                                                            ? (member.billingCycle && member.billingCycle !== "none" ? member.billingCycle : "Monthly")
                                                            : (member.billingCycle && member.billingCycle !== "none" ? member.billingCycle : "-")}
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.validity }</span>
                                                    <span className="detail-value">
                                                        {Number(member.durationDays || 0) > 0
                                                            ? `${member.durationDays} Days`
                                                            : translations.lifetime }
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.orderdiscount }</span>
                                                    <span className="detail-value discount-value-highlight">{discountDisplay}</span>
                                                </div>
                                                {benefits.discountType !== "fixed" && (
                                                    <div className="detail-item">
                                                        <span className="detail-label">{translations.maxdiscount }</span>
                                                        <span className="detail-value">
                                                            {Number(benefits.maxDiscountAmount || 0) > 0
                                                                ? fmt(benefits.maxDiscountAmount)
                                                                : translations.unlimited }
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.minorderamount }</span>
                                                    <span className="detail-value">
                                                        {Number(benefits.minOrderAmount || 0) > 0 ? fmt(benefits.minOrderAmount) : "-"}
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.monthlylimit }</span>
                                                    <span className="detail-value">
                                                        {Number(benefits.monthlyDiscountLimit || 0) > 0
                                                            ? fmt(benefits.monthlyDiscountLimit)
                                                            : translations.unlimited }
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.freedelivery }</span>
                                                    <span className="detail-value">
                                                        {benefits.freeDelivery
                                                            ? Number(benefits.freeDeliveryMinOrder || 0) > 0
                                                                ? `Yes (Min ${fmt(benefits.freeDeliveryMinOrder)})`
                                                                : translations.yes 
                                                            : translations.no }
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.priorityreservation }</span>
                                                    <span className="detail-value">
                                                        {benefits.priorityReservation ? translations.yes  : translations.no }
                                                    </span>
                                                </div>
                                                <div className="detail-item">
                                                    <span className="detail-label">{translations.allowcouponstacking }</span>
                                                    <span className="detail-value">
                                                        {benefits.allowCouponStacking ? translations.yes  : translations.no }
                                                    </span>
                                                </div>
                                                <div className="detail-item full-span">
                                                    <span className="detail-label">{translations.ordertypes }</span>
                                                    <span className="detail-value">{orderTypesDisplay}</span>
                                                </div>
                                            </div>

                                            <div>
                                                <span
                                                    className="detail-label d-block mb-2"
                                                    style={{ fontSize: "12px", fontWeight: 500, opacity: 0.7 }}
                                                >
                                                    {translations.Branches }
                                                    {member.planLevel === "branch" && eligibleBranchNames.length > 0
                                                        ? ` (${eligibleBranchNames.length})`
                                                        : ""}
                                                </span>
                                                <div className="detail-chips-list">
                                                    {eligibleBranchesList.map((branchLabel, idx) => (
                                                        <span key={`${branchLabel}_${idx}`} className="detail-soft-chip neutral">
                                                            {branchLabel}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>

                                            {taxesList.length > 0 ? (
                                                <div>
                                                    <span
                                                        className="detail-label d-block mb-2"
                                                        style={{ fontSize: "12px", fontWeight: 500, opacity: 0.7 }}
                                                    >
                                                        {translations.taxes }
                                                    </span>
                                                    <div className="detail-chips-list">
                                                        {taxesList.map((tax, idx) => {
                                                            const rateText =
                                                                tax.taxtype === "percentage"
                                                                    ? `${Number(tax.price || 0)}%`
                                                                    : fmt(tax.price || 0);
                                                            const compText = tax.taxcomputation
                                                                ? ` · ${translations[tax.taxcomputation] || tax.taxcomputation}`
                                                                : "";
                                                            return (
                                                                <span key={`${tax.taxid}_${idx}`} className="detail-soft-chip neutral">
                                                                    {tax.taxname} ({rateText}{compText}) — {fmt(tax.calculatedAmount || 0)}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ) : null}

                                            {allowancesList.length > 0 ? (
                                                <div>
                                                    <span
                                                        className="detail-label d-block mb-2"
                                                        style={{ fontSize: "12px", fontWeight: 500, opacity: 0.7 }}
                                                    >
                                                        {translations.itemallowances }
                                                    </span>
                                                    <div className="detail-chips-list">
                                                        {allowancesList.map((a, idx) => (
                                                            <span key={`${a.itemid}_${idx}`} className="detail-soft-chip">
                                                                {a.itemname || `Item #${a.itemid}`} — {Number(a.usedQty ?? 0)} / {a.maxQtyPerPeriod || 1} ({formatAllowancePeriod(a.period, translations)})
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>

                                        {member.termsAndConditions ? (
                                            <div className="detail-description-box">
                                                <span className="detail-label">{translations.termsandconditions }</span>
                                                <p className="detail-description-text">{member.termsAndConditions}</p>
                                            </div>
                                        ) : null}
                                    </>
                                ) : null}

                                {/* Payment History Tab */}
                                {detailTab === "payments" ? (
                                    paymentHistory.length === 0 ? (
                                        <p className="member-empty-note">
                                            {translations.norecordsfound }
                                        </p>
                                    ) : (
                                        <div className="tablediv member-history-tablediv">
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>{translations.date }</th>
                                                        <th>{translations.invoiceno }</th>
                                                        <th>{translations.method }</th>
                                                        <th>{translations.Amount }</th>
                                                        <th>{translations.status }</th>
                                                        <th>{translations.reference }</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {paymentHistory.map((p, idx) => (
                                                        <tr key={`${p.transactionRef || idx}-${idx}`}>
                                                            <td>{p.paidAtFormatted || p.paidAt || "-"}</td>
                                                            <td>
                                                                <span className="mono-ref">{p.invoiceNo || "-"}</span>
                                                            </td>
                                                            <td>{formatPaymentMethod(p.paymentMethod, p.provider)}</td>
                                                            <td>
                                                                <strong>{fmt(p.totalAmount ?? p.amount ?? 0)}</strong>
                                                                {Number(p.taxAmount || 0) > 0 ? (
                                                                    <span className="sub-meta-text">
                                                                        {fmt(p.amount || 0)} + {fmt(p.taxAmount)} tax
                                                                    </span>
                                                                ) : null}
                                                            </td>
                                                            <td>
                                                                <span className="member-status-pill status-active">
                                                                    {p.paymentStatus || "Paid"}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <span className="mono-ref">{p.transactionRef || "-"}</span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )
                                ) : null}

                                {/* Order Savings Log Tab */}
                                {detailTab === "redemptions" ? (
                                    redemptionLogs.length === 0 ? (
                                        <p className="member-empty-note">
                                            {translations.norecordsfound }
                                        </p>
                                    ) : (
                                        <div className="tablediv member-history-tablediv">
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>{translations.orderno }</th>
                                                        <th>{translations.branch }</th>
                                                        <th>{translations.date }</th>
                                                        <th>{translations.channel }</th>
                                                        <th>{translations.ordertotal }</th>
                                                        <th>{translations.saved }</th>
                                                        <th>{translations.status }</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {redemptionLogs.map((log, idx) => {
                                                        const totalSavedOnOrder =
                                                            Number(log.discountamount || 0) +
                                                            Number(log.freeDeliverySaved || 0) +
                                                            Number(log.allowanceSavings || 0);
                                                        const logBranch =
                                                            log.branchid != null
                                                                ? branchMap.get(Number(log.branchid)) || `Branch #${log.branchid}`
                                                                : "-";
                                                        return (
                                                            <tr key={`${log.orderId || idx}-${idx}`}>
                                                                <td>
                                                                    <span className="mono-ref">
                                                                        {log.orderno != null ? `#${log.orderno}` : log.orderId || "-"}
                                                                    </span>
                                                                </td>
                                                                <td>{logBranch}</td>
                                                                <td>{log.redeemedAtFormatted || log.redeemedAt || "-"}</td>
                                                                <td>{formatChannelLabel(log.channel)}</td>
                                                                <td>{fmt(log.ordertotal || 0)}</td>
                                                                <td>
                                                                    <strong>{fmt(totalSavedOnOrder)}</strong>
                                                                </td>
                                                                <td>
                                                                    <span
                                                                        className={`member-status-pill ${log.status === "released" ? "status-expired" : "status-active"
                                                                            }`}
                                                                    >
                                                                        {log.status || "redeemed"}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )
                                ) : null}
                            </Fragment>
                        ) : null}
                    </div>

                    <div className="modal-footer">
                        {loading && canEditMember && onOpenPayQr ? (
                            <Skeleton animation="wave" variant="rounded" width={132} height={38} sx={{ borderRadius: "8px" }} />
                        ) : !loading && member && canEditMember && onOpenPayQr ? (
                            <button
                                type="button"
                                className="submit-btn d-inline-flex align-items-center gap-1"
                                onClick={() => onOpenPayQr(member)}
                            >
                                <QrCode2Icon fontSize="small" />
                                <span>
                                    {member.status === "pending_payment"
                                        ? translations.collectpaybyqr 
                                        : translations.renewbyqr }
                                </span>
                            </button>
                        ) : null}
                        <button type="button" className="cancelbtn" onClick={onClose}>
                            {translations.close}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MemberDetailModal;