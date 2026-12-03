import LocationOnIcon from "@mui/icons-material/LocationOn";
import StorefrontIcon from "@mui/icons-material/Storefront";
import { useMemo } from "react";
import { useLanguage } from "../../../Context/useLanguage";
import { formatAllowancePeriod, formatPlanMoney, resolvePlanCurrencyDetails } from "../../../utils/membershipFormUtils";
import MembershipPlanIcon from "./MembershipPlanIcon";
import "../../../Scss/Pages/Custom/deletemodal.scss";

const ORDER_TYPE_LABELS = {
    "Dine-in": "Dine-in",
    Takeaway: "Takeaway",
    Delivery: "Delivery",
    Pickup: "Pickup",
    "Quick Order": "Quick Order",
};

const MembershipPlanDetailModal = ({
    open,
    onClose,
    plan,
    branches = [],
    taxes = [],
    defaultCurrency = "$",
}) => {
    const { translations } = useLanguage();

    const branchMap = useMemo(
        () => new Map((branches || []).map((b) => [Number(b.branchid), b.branchname])),
        [branches]
    );
    const taxMap = useMemo(
        () => new Map((taxes || []).map((t) => [Number(t.taxid), `${t.taxname} (${t.price}%)`])),
        [taxes]
    );

    if (!open || !plan) return null;

    const currencyDetails = resolvePlanCurrencyDetails(plan, branches, defaultCurrency);
    const fmt = (val, overrides = {}) => formatPlanMoney(val, plan, branches, defaultCurrency, overrides);
    const benefits = plan.benefits || {};
    const isPaid = plan.planType === "paid";

    const planCurrency = String(plan.currency || currencyDetails.currency || "").trim().toUpperCase();
    const currencyMatchingBranches = (branches || []).filter((b) => {
        if (plan.businessid != null && Number(b.businessid) !== Number(plan.businessid)) return false;
        const bCur = String(b.currency || "").trim().toUpperCase();
        return !planCurrency || !bCur || bCur === planCurrency;
    });

    const branchesDisplay =
        plan.planLevel === "branch"
            ? (Array.isArray(plan.branchids) && plan.branchids.length > 0
                ? plan.branchids.map((id) => branchMap.get(Number(id)) || `#${id}`).join(", ")
                : "-")
            : currencyMatchingBranches.length > 0
                ? currencyMatchingBranches.map((b) => b.branchname).filter(Boolean).join(", ")
                : planCurrency
                    ? `${translations.all } ${planCurrency} ${translations.Branches }`
                    : translations.allbranches ;

    const orderTypesDisplay =
        Array.isArray(plan.ordertypes) && plan.ordertypes.length > 0
            ? plan.ordertypes.map((ot) => ORDER_TYPE_LABELS[ot] || ot).join(", ")
            : translations.all ;

    const taxesDisplay =
        Array.isArray(plan.taxIds) && plan.taxIds.length > 0
            ? plan.taxIds.map((id) => taxMap.get(Number(id)) || `#${id}`).join(", ")
            : "-";

    const discountDisplay =
        benefits.discountType === "percentage"
            ? `${Number(benefits.discountValue || 0)}%`
            : benefits.discountType === "fixed"
                ? fmt(benefits.discountValue || 0)
                : translations.none ;

    const planTypeDisplay =
        plan.planType === "paid"
            ? translations.paidplan 
            : plan.planType === "tier_spend"
                ? translations.spendtier 
                : translations.visittier ;

    return (
        <div className="modal fade show membership-detail-modal" tabIndex="-1" onClick={onClose}>
            <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="modal-header">
                        <h5 className="modal-title">
                            {translations.membershipplandetails }
                        </h5>
                        <button
                            type="button"
                            className="btn-close closebtn"
                            onClick={onClose}
                            aria-label={translations.close}
                        />
                    </div>

                    <div className="modal-body membership-modal-body">
                        <div className="detail-hero-card">
                            <div className="detail-hero-info">
                                <span
                                    className="plan-badge-pill"
                                    style={{
                                        backgroundColor: plan.badgeColor || "#0d9488",
                                        color: "#fff",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "4px 12px",
                                        borderRadius: 999,
                                        fontSize: 12,
                                        fontWeight: 700,
                                        width: "fit-content",
                                    }}
                                >
                                    <MembershipPlanIcon icon={plan.icon} fontSize="inherit" />
                                    {plan.badgeText || "VIP"}
                                </span>
                                <h4 className="detail-member-name" style={{ marginTop: 4 }}>
                                    {plan.planname || "-"}
                                </h4>
                                {plan.tagline ? (
                                    <p style={{ margin: "2px 0 0", opacity: 0.78, fontSize: 13 }}>
                                        {plan.tagline}
                                    </p>
                                ) : null}
                            </div>
                            <span className={`member-status-pill ${plan.status ? "status-active" : "status-expired"}`}>
                                {plan.status ? translations.active  : translations.inactive }
                            </span>
                        </div>

                        <div className="detail-grid">
                            <div className="detail-item">
                                <span className="detail-label">{translations.businessname }</span>
                                <span className="detail-value">{plan.businessname || "-"}</span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.scope }</span>
                                <span className="detail-value">
                                    <span className={`coupon-scope-badge ${plan.planLevel === "branch" ? "branch" : "business"}`}>
                                        {plan.planLevel === "branch" ? <LocationOnIcon /> : <StorefrontIcon />}
                                        <span>
                                            {plan.planLevel === "branch"
                                                ? translations.branchlevel 
                                                : translations.businesslevel }
                                        </span>
                                    </span>
                                </span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.Branches }</span>
                                <span className="detail-value">{branchesDisplay}</span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.plantype }</span>
                                <span className="detail-value">{planTypeDisplay}</span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.Price }</span>
                                <span className="detail-value discount-value-highlight">
                                    {isPaid ? fmt(plan.price || 0) : translations.free }
                                </span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.billingcycle }</span>
                                <span className="detail-value" style={{ textTransform: "capitalize" }}>
                                    {isPaid
                                        ? (plan.billingCycle && plan.billingCycle !== "none" ? plan.billingCycle : "Monthly")
                                        : (plan.billingCycle && plan.billingCycle !== "none" ? plan.billingCycle : "-")}
                                </span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.currency }</span>
                                <span className="detail-value">
                                    {currencyDetails.currency
                                        ? `${currencyDetails.currency} (${currencyDetails.currencysymbol})`
                                        : currencyDetails.currencysymbol || "-"}
                                    {plan.country ? ` · ${plan.country}` : ""}
                                </span>
                            </div>

                            {isPaid ? (
                                <div className="detail-item">
                                    <span className="detail-label">{translations.signupfee }</span>
                                    <span className="detail-value">
                                        {Number(plan.signupFee || 0) > 0 ? fmt(plan.signupFee) : "-"}
                                    </span>
                                </div>
                            ) : (
                                <div className="detail-item">
                                    <span className="detail-label">{translations.lookbackdays }</span>
                                    <span className="detail-value">
                                        {Number(plan.lookbackDays || 0) > 0
                                            ? `${plan.lookbackDays} Days`
                                            : translations.lifetime }
                                    </span>
                                </div>
                            )}

                            <div className="detail-item">
                                <span className="detail-label">{translations.validity }</span>
                                <span className="detail-value">
                                    {Number(plan.durationDays || 0) > 0
                                        ? `${plan.durationDays} Days`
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
                                    {benefits.allowCouponStacking
                                        ? translations.yes 
                                        : translations.no }
                                </span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.ordertypes }</span>
                                <span className="detail-value">{orderTypesDisplay}</span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.taxes }</span>
                                <span className="detail-value">{taxesDisplay}</span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.activemembers }</span>
                                <span className="detail-value">{plan.activeMemberCount || 0}</span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.status }</span>
                                <span className="detail-value">
                                    {plan.status ? translations.active  : translations.inactive }
                                </span>
                            </div>

                            <div className="detail-item">
                                <span className="detail-label">{translations.createdat }</span>
                                <span className="detail-value">{plan.createdAtFormatted || plan.createdAt || "-"}</span>
                            </div>
                        </div>

                        {Array.isArray(plan.itemAllowances) && plan.itemAllowances.length > 0 ? (
                            <div className="detail-description-box" style={{ marginTop: 12 }}>
                                <span className="detail-label">{translations.itemallowances }</span>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                                    {plan.itemAllowances.map((a, idx) => (
                                        <span
                                            key={`${a.itemid}_${idx}`}
                                            style={{
                                                padding: "4px 10px",
                                                borderRadius: 999,
                                                fontSize: 12.5,
                                                fontWeight: 600,
                                                backgroundColor: "rgba(13, 148, 136, 0.12)",
                                                color: "#0f766e",
                                            }}
                                        >
                                            {a.itemname || `Item #${a.itemid}`} — {a.maxQtyPerPeriod || 1} / {formatAllowancePeriod(a.period, translations)}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        <div className="detail-description-box" style={{ marginTop: 12 }}>
                            <span className="detail-label">{translations.termsandconditions }</span>
                            <p className="detail-description-text">{plan.termsAndConditions || "-"}</p>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="cancelbtn" onClick={onClose}>
                            {translations.close}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MembershipPlanDetailModal;
