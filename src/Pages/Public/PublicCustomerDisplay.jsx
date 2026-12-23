import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import ReceiptIcon from "@mui/icons-material/Receipt";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import { Tooltip } from "@mui/material";

import LanguageDropdown from "../../Components/General/LanguageDropdown";
import BranchInactiveView from "../../Components/Public/BranchInactiveView";
import LoadingSpinner from "../../Pages/Custom/LoadingSpinner";
import { useLanguage } from "../../Context/useLanguage";
import formatCurrency from "../../utils/FormatCurrency";
import { formatDealItemsSummary } from "../../utils/dealItemFormatter";
import {
    getCachedCustomerDisplayState,
    subscribeToCustomerDisplay,
} from "../../utils/customerDisplaySync";
import "../../Scss/Public/public-customer-display.scss";

/** Dietary classifier helper */
const getItemDietKind = (item) => {
    if (!item) return null;
    if (item.isVeg === true || item.isveg === true) return "veg";
    if (item.isVeg === false || item.isveg === false) return "nonveg";
    if (item.isNonVeg === true || item.isnonveg === true) return "nonveg";
    const raw = item.itemtype ?? item.itemType ?? item.foodtype ?? item.dietKind ?? "";
    const s = String(raw).trim().toLowerCase();
    if (s.includes("nonveg") || s.includes("non-veg")) return "nonveg";
    if (s.includes("veg")) return "veg";
    return null;
};

/** Web Audio API soft notification chime (pleasant 2-tone arpeggio) */
const playChimeTone = () => {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(659.25, now); // E5
        osc.frequency.setValueAtTime(880, now + 0.1); // A5

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.36);
    } catch {
        /* ignore audio restrictions */
    }
};

const PublicCustomerDisplay = () => {
    const { ownerId, branchId, stationId } = useParams();
    const { translations, language, isRtl } = useLanguage();
    const t = useMemo(() => translations || {}, [translations]);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const dateLocale = useMemo(() => {
        if (!isRtl) return [];
        const langLower = String(language || "").toLowerCase();
        if (langLower.includes("farsi") || langLower.includes("fa") || langLower.includes("persian")) {
            return "fa-IR-u-nu-latn";
        }
        return "ar-SA-u-nu-latn";
    }, [isRtl, language]);

    // Component State
    const [loading, setLoading] = useState(true);
    const [branchData, setBranchData] = useState(null);
    const [stationData, setStationData] = useState(null);
    const [isBranchInactive, setIsBranchInactive] = useState(false);
    const [isOnline, setIsOnline] = useState(true);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [currentTime, setCurrentTime] = useState(new Date());

    // Live POS Display State
    const [displayState, setDisplayState] = useState(() => {
        const cached = getCachedCustomerDisplayState(stationId);
        return (
            cached || {
                state: "IDLE",
                orderType: "Quick",
                cartLines: [],
                totals: {
                    subtotal: 0,
                    itemDiscount: 0,
                    overallDiscount: 0,
                    beforeTaxCharges: [],
                    taxBreakdown: [],
                    taxesTotal: 0,
                    afterTaxCharges: [],
                    serviceCharges: 0,
                    deliveryCharges: 0,
                    tip: 0,
                    roundoff: null,
                    roundedAmount: 0,
                    grandTotal: 0,
                },
                paymentInfo: null,
                orderSuccess: null,
            }
        );
    });

    const prevCartCountRef = useRef(displayState.cartLines?.length || 0);

    // Live Clock Interval
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Fullscreen Support
    const getFullscreenElement = () =>
        document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
    const [isFullscreen, setIsFullscreen] = useState(() => !!getFullscreenElement());

    useEffect(() => {
        const syncFullscreen = () => setIsFullscreen(!!getFullscreenElement());
        document.addEventListener("fullscreenchange", syncFullscreen);
        document.addEventListener("webkitfullscreenchange", syncFullscreen);
        return () => {
            document.removeEventListener("fullscreenchange", syncFullscreen);
            document.removeEventListener("webkitfullscreenchange", syncFullscreen);
        };
    }, []);

    const handleFullscreenToggle = async () => {
        const root = document.documentElement;
        try {
            if (getFullscreenElement()) {
                if (document.exitFullscreen) await document.exitFullscreen();
                else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
            } else if (root.requestFullscreen) {
                await root.requestFullscreen();
            } else if (root.webkitRequestFullscreen) {
                await root.webkitRequestFullscreen();
            }
        } catch {
            /* ignore */
        }
    };

    // Format Currency Helper
    const formatMoney = useCallback(
        (amount) => {
            if (amount === undefined || amount === null || isNaN(Number(amount))) return "0.00";
            const dec = branchData?.decimal ?? 2;
            const thousand = branchData?.thousandseparator ?? ",";
            const decimalSep = branchData?.decimalseparator ?? ".";
            const symbol = branchData?.currencysymbol ?? "$";
            const position = branchData?.currencyposition || "left";
            return formatCurrency(amount, dec, thousand, decimalSep, symbol, position);
        },
        [branchData]
    );

    // Format Order Type Helper (prevents numeric IDs/indexes from displaying)
    const formatOrderType = useCallback(
        (rawType) => {
            if (!rawType) return t.quickorder || t.quick;
            const str = String(rawType).trim();
            if (str.toLowerCase() === "quick" || str.toLowerCase() === "quick order") {
                return t.quickorder || t.quick;
            }
            if (/^\d+$/.test(str)) {
                const match = branchData?.orderTypeDetails?.find((ot) => String(ot.ordertypeid) === str);
                if (match?.ordertypename) {
                    const matchedName = String(match.ordertypename).trim();
                    const compactMatch = matchedName.toLowerCase().replace(/[\s_-]+/g, "");
                    if (compactMatch === "takeaway" && t.takeaway) return t.takeaway;
                    if ((compactMatch === "dinein" || compactMatch === "dine-in") && t.dinein) return t.dinein;
                    if (compactMatch === "delivery" && t.delivery) return t.delivery;
                    if (compactMatch === "pickup" && t.pickup) return t.pickup;
                    if (compactMatch === "quickorder" && t.quickorder) return t.quickorder;
                    return matchedName;
                }
                if (str === "1") return t.quickorder;
                if (str === "2") return t.takeaway;
                if (str === "3") return t.dinein;
                if (str === "4") return t.delivery;
            }
            const compact = str.toLowerCase().replace(/[\s_-]+/g, "");
            if (compact === "takeaway" && t.takeaway) return t.takeaway;
            if ((compact === "dinein" || compact === "dine-in") && t.dinein) return t.dinein;
            if (compact === "delivery" && t.delivery) return t.delivery;
            if (compact === "pickup" && t.pickup) return t.pickup;
            if (compact === "quickorder" && t.quickorder) return t.quickorder;
            return str;
        },
        [t, branchData]
    );

    // Initial Fetch Metadata & Fallback Polling
    const fetchMetadata = useCallback(async () => {
        if (!ownerId || !branchId || !stationId) return;
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/PublicCustomerDisplay/${ownerId}/${branchId}/${stationId}`
            );
            const data = await res.json();
            if (res.ok) {
                if (data.branch?.status === false) {
                    setIsBranchInactive(true);
                } else {
                    setIsBranchInactive(false);
                }
                setBranchData(data.branch);
                setStationData(data.station);
                setIsOnline(true);

                if (data.displayState) {
                    setDisplayState((prev) => {
                        // Only override if incoming is newer or local is idle
                        if (!prev || (data.displayState.updatedAt || 0) >= (prev.updatedAt || 0)) {
                            return data.displayState;
                        }
                        return prev;
                    });
                }
            } else {
                setIsOnline(false);
            }
        } catch (err) {
            console.warn("Failed fetching customer display data:", err);
            setIsOnline(false);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, ownerId, branchId, stationId]);

    useEffect(() => {
        fetchMetadata();
        // Fallback polling every 5 seconds for remote tablet sync
        const pollTimer = setInterval(fetchMetadata, 5000);
        return () => clearInterval(pollTimer);
    }, [fetchMetadata]);

    // Real-Time Local & Storage Synchronization (BroadcastChannel API)
    useEffect(() => {
        if (!stationId) return;

        const unsubscribe = subscribeToCustomerDisplay(stationId, (newState) => {
            if (!newState) return;
            setDisplayState(newState);
            setIsOnline(true);

            // Play chime if items were added
            const newCount = newState.cartLines?.length || 0;
            if (soundEnabled && newCount > prevCartCountRef.current) {
                playChimeTone();
            }
            prevCartCountRef.current = newCount;
        });

        return () => {
            unsubscribe();
        };
    }, [stationId, soundEnabled]);

    // Active state derived values
    const cartLines = displayState.cartLines || [];
    const totals = displayState.totals || {
        subtotal: 0,
        itemDiscount: 0,
        overallDiscount: 0,
        beforeTaxCharges: [],
        taxesTotal: 0,
        taxBreakdown: [],
        afterTaxCharges: [],
        serviceCharges: 0,
        deliveryCharges: 0,
        tip: 0,
        roundoff: null,
        roundedAmount: 0,
        grandTotal: 0,
    };
    const isCartActive = cartLines.length > 0 && displayState.state !== "ORDER_SUCCESS";
    const membershipDiscount = Number(totals.membershipDiscount || 0);
    const totalQuantity = cartLines.reduce((acc, l) => acc + (Number(l.quantity) || 1), 0);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME || "SavoryOps";

    if (isBranchInactive) {
        return <BranchInactiveView branchName={branchData?.branchname || ""} type="POS" />;
    }

    if (loading && !branchData) {
        return <LoadingSpinner type="page" />;
    }

    return (
        <div
            className={`customer-display-wrapper ${isRtl ? "rtl-mode" : ""}`}
            dir={isRtl ? "rtl" : "ltr"}
        >
            {/* Top Navigation / Brand Header */}
            <header className="cfd-header">
                <div className="cfd-header-left">
                    {branchData?.logo ? (
                        <img
                            src={branchData.logo}
                            alt={branchData.branchname || "Logo"}
                            className="cfd-branch-logo"
                        />
                    ) : (
                        <div className="cfd-logo-placeholder">
                            <RestaurantIcon />
                        </div>
                    )}
                    <div className="cfd-brand-text">
                        <h1 className="cfd-branch-name">{branchData?.branchname || softwareName}</h1>
                        <span className="cfd-station-badge">
                            {stationData?.posstationname || t.posstation}
                            {stationData?.stationcode ? ` [${stationData.stationcode}]` : ""}
                        </span>
                    </div>

                    {/* Live Clock */}
                    <div className="cfd-clock">
                        <span className="cfd-time">
                            {currentTime.toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                        <span className="cfd-date">
                            {currentTime.toLocaleDateString(dateLocale, { weekday: "short", month: "short", day: "numeric" })}
                        </span>
                    </div>
                </div>

                <div className="cfd-header-right">
                    {/* Sync Status Badge */}
                    <div className={`cfd-status-pill ${isOnline ? "online" : "offline"}`}>
                        <FiberManualRecordIcon className="status-dot" fontSize="inherit" />
                        <span>{isOnline ? t.live : t.offline}</span>
                    </div>

                    {/* Sound Mute Toggle */}
                    <Tooltip title={soundEnabled ? t.muteloginprompt : t.unmuteloginprompt}>
                        <button
                            type="button"
                            className="cfd-icon-btn"
                            onClick={() => setSoundEnabled((prev) => !prev)}
                            aria-label={soundEnabled ? t.muteloginprompt : t.unmuteloginprompt}
                        >
                            {soundEnabled ? <VolumeUpIcon fontSize="small" /> : <VolumeOffIcon fontSize="small" />}
                        </button>
                    </Tooltip>

                    {/* Fullscreen Toggle */}
                    <Tooltip title={isFullscreen ? t.exitfullscreen : t.fullscreen}>
                        <button
                            type="button"
                            className="cfd-icon-btn"
                            onClick={handleFullscreenToggle}
                            aria-label={isFullscreen ? t.exitfullscreen : t.fullscreen}
                        >
                            {isFullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
                        </button>
                    </Tooltip>

                    {/* Language Dropdown */}
                    <div className="cfd-lang-wrapper">
                        <LanguageDropdown />
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className={`cfd-main-container ${!isCartActive || displayState.state === "ORDER_SUCCESS" ? "single-view" : ""}`}>
                {displayState.state === "ORDER_SUCCESS" ? (
                    /* STATE 1: ORDER_SUCCESS (Order placed confirmation) */
                    <div className="cfd-state-card success-card">
                        <div className="cfd-success-icon-bubble">
                            <CheckCircleIcon className="check-icon" />
                        </div>
                        <h2 className="cfd-success-heading">{t.thankyouorder}</h2>

                        {displayState.orderSuccess?.tokenNo && (
                            <div className="cfd-token-hero">
                                <span className="cfd-token-caption">{t.tokennumber}</span>
                                <span className="cfd-token-number">#{displayState.orderSuccess.tokenNo}</span>
                            </div>
                        )}

                        {displayState.orderSuccess?.paymentConfirmed && (
                            <p className="cfd-order-payment-confirmed">
                                {t.paymentreceived}
                            </p>
                        )}

                        {displayState.orderSuccess?.orderNo && (
                            <p className="cfd-order-number-ref">
                                {t.orderno}: {displayState.orderSuccess.orderNo}
                            </p>
                        )}

                        <p className="cfd-success-subtext">
                            {t.orderbeingprepared}
                        </p>
                    </div>
                ) : isCartActive ? (
                    <>
                        {/* LEFT COLUMN: Cart Items */}
                        <section className="cfd-left-column">
                            <div className="cfd-cart-card">
                                <div className="cfd-cart-card-header">
                                    <div className="cfd-order-type-tag">
                                        <ShoppingBagIcon fontSize="small" />
                                        <span>{formatOrderType(displayState.orderType)}</span>
                                    </div>
                                    <span className="cfd-items-badge">
                                        {totalQuantity} {totalQuantity === 1 ? t.item : t.items}
                                    </span>
                                </div>

                                {/* Scrollable Cart Items List */}
                                <div className="cfd-cart-items-scroll">
                                    {cartLines.map((line, idx) => {
                                        const dietKind = getItemDietKind(line);
                                        const hasAddons = Array.isArray(line.addons) && line.addons.length > 0;
                                        const isDeal = Boolean(line.isDeal || line.isdeal);
                                        const dealItems = line.bundleItems || line.bundleitems || [];

                                        return (
                                            <div key={line.cartLineKey || line.key || idx} className="cfd-cart-item-row">
                                                <div className="cfd-item-info">
                                                    <div className="cfd-item-title-line">
                                                        {dietKind && (
                                                            <span className={`cfd-diet-dot ${dietKind}`} title={dietKind} />
                                                        )}
                                                        <span className="cfd-item-name">
                                                            {line.itemname || line.name || t.item}
                                                        </span>
                                                    </div>

                                                    {/* Deal & Combo Items summary */}
                                                    {isDeal && dealItems.length > 0 && (
                                                        <div className="cfd-deal-summary">
                                                            <span className="cfd-deal-tag">{t.dealsbundles}:</span>
                                                            <span>{formatDealItemsSummary(dealItems, line.bundletype)}</span>
                                                        </div>
                                                    )}

                                                    {/* Addons List */}
                                                    {hasAddons && (
                                                        <div className="cfd-addons-chips">
                                                            {line.addons.map((ad, aIdx) => (
                                                                <span key={aIdx} className="cfd-addon-chip">
                                                                    +{ad.addonname || ad.name} ({formatMoney(ad.price)})
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Special Instructions */}
                                                    {line.specialRequest && (
                                                        <span className="cfd-special-note">
                                                            {t.note}: {line.specialRequest}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="cfd-item-pricing">
                                                    <span className="cfd-qty-pill">x{line.quantity}</span>
                                                    <span className="cfd-line-total">
                                                        {formatMoney(line.itemprice != null ? Number(line.itemprice) * line.quantity : line.price * line.quantity)}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        {/* RIGHT COLUMN: Bill Details & Amount Breakdown */}
                        <section className="cfd-right-column">
                            <div className="cfd-summary-card">
                                <div className="cfd-summary-card-header">
                                    <ReceiptIcon fontSize="medium" />
                                    <h3>{t.billdetails}</h3>
                                </div>

                                <div className="cfd-bill-summary">
                                    <div className="cfd-summary-line">
                                        <span>{t.subtotal}</span>
                                        <span>{formatMoney(totals.subtotal)}</span>
                                    </div>

                                    {(() => {
                                        const couponDiscountVal =
                                            Number(totals.itemDiscount || 0) + Number(totals.overallDiscount || 0);
                                        const loyaltyDiscountVal = Number(totals.loyaltyDiscount || 0);
                                        const loyaltyPtsRedeemed = Number(totals.loyaltyPointsRedeemed || 0);
                                        const loyaltyPtsEarned = Number(totals.loyaltyEstimatedEarnPoints || 0);
                                        const allowSave = Number(totals.membershipAllowanceSavings || 0);
                                        const planSave = Number(totals.membershipPlanDiscount || 0);
                                        const hasMembershipRow =
                                            membershipDiscount > 0 || Boolean(totals.membershipCode);
                                        const afterMemberVal =
                                            totals.afterMembership != null
                                                ? Number(totals.afterMembership)
                                                : Math.max(0, (Number(totals.subtotal) || 0) - membershipDiscount);
                                        const netSubtotalVal =
                                            totals.netSubtotal != null
                                                ? Number(totals.netSubtotal)
                                                : Math.max(0, (Number(totals.subtotal) || 0) - membershipDiscount - couponDiscountVal - loyaltyDiscountVal);
                                        const couponPctBadge =
                                            totals.couponCode &&
                                                String(totals.couponDiscountType || "").toLowerCase() === "percentage" &&
                                                Number(totals.couponDiscountValue) > 0
                                                ? ` (${totals.couponCode} · ${totals.couponDiscountValue}%)`
                                                : totals.couponCode
                                                    ? ` (${totals.couponCode})`
                                                    : "";

                                        return (
                                            <>
                                                {hasMembershipRow && (
                                                    <>
                                                        <div className="cfd-summary-line savings membership">
                                                            <span className="cfd-savings-label">
                                                                <LocalOfferIcon fontSize="small" />
                                                                {t.membershipdiscount}
                                                                {(totals.membershipBadgeText || totals.membershipCode) && (
                                                                    <span className="cfd-summary-rate">
                                                                        {" "}({totals.membershipBadgeText || "VIP"}
                                                                        {totals.membershipPlanName ? ` · ${totals.membershipPlanName}` : ""}
                                                                        {totals.membershipCode ? ` · ${totals.membershipCode}` : ""})
                                                                    </span>
                                                                )}
                                                            </span>
                                                            <span className="cfd-savings-val">
                                                                {membershipDiscount > 0
                                                                    ? `- ${formatMoney(membershipDiscount)}`
                                                                    : ""}
                                                            </span>
                                                        </div>
                                                        {allowSave > 0 && planSave > 0 && (
                                                            <div className="cfd-summary-line subhint">
                                                                <span>
                                                                    {t.freeitems} {formatMoney(allowSave)} · {t.plan} {formatMoney(planSave)}
                                                                </span>
                                                                <span />
                                                            </div>
                                                        )}
                                                        {membershipDiscount > 0 && couponDiscountVal > 0 && (
                                                            <div className="cfd-summary-line intermediate">
                                                                <span>{t.aftermembership}</span>
                                                                <span>{formatMoney(afterMemberVal)}</span>
                                                            </div>
                                                        )}
                                                    </>
                                                )}

                                                {couponDiscountVal > 0 && (
                                                    <div className="cfd-summary-line savings">
                                                        <span className="cfd-savings-label">
                                                            <LocalOfferIcon fontSize="small" />
                                                            {t.discount || t.yousaved}
                                                            {couponPctBadge && <span className="cfd-summary-rate">{couponPctBadge}</span>}
                                                        </span>
                                                        <span className="cfd-savings-val">- {formatMoney(couponDiscountVal)}</span>
                                                    </div>
                                                )}

                                                {loyaltyDiscountVal > 0 && (
                                                    <div className="cfd-summary-line savings">
                                                        <span className="cfd-savings-label">
                                                            <LocalOfferIcon fontSize="small" />
                                                            {t.loyaltypointsdiscount}
                                                            {loyaltyPtsRedeemed > 0 && (
                                                                <span className="cfd-summary-rate">
                                                                    {` (${loyaltyPtsRedeemed} ${t.loyaltypointsabbr})`}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className="cfd-savings-val">- {formatMoney(loyaltyDiscountVal)}</span>
                                                    </div>
                                                )}

                                                {(membershipDiscount > 0 || couponDiscountVal > 0 || loyaltyDiscountVal > 0) && (
                                                    <div className="cfd-summary-line intermediate strong">
                                                        <span>{t.netsubtotal}</span>
                                                        <span>{formatMoney(netSubtotalVal)}</span>
                                                    </div>
                                                )}

                                                {loyaltyPtsEarned > 0 && (
                                                    <div className="cfd-summary-line subhint">
                                                        <span>{`${t.loyaltywillearn} +${loyaltyPtsEarned} ${t.loyaltypointsabbr}`}</span>
                                                        <span />
                                                    </div>
                                                )}
                                            </>
                                        );
                                    })()}

                                    {/* Before Tax Charges (e.g. Additional Charges (13%)) */}
                                    {Array.isArray(totals.beforeTaxCharges) &&
                                        totals.beforeTaxCharges.map((c, idx) => (
                                            <div key={c.id || idx} className="cfd-summary-line fee">
                                                <span>
                                                    {c.name}{" "}
                                                    {c.val != null && c.val !== "" ? (
                                                        <span className="cfd-summary-rate">
                                                            ({c.chargetype === "percentage" ? `${c.val}%` : formatMoney(c.val)})
                                                        </span>
                                                    ) : null}
                                                </span>
                                                <span>{formatMoney(c.amount)}</span>
                                            </div>
                                        ))}

                                    {/* Taxes Breakdown (e.g. Goods & Services Tax (GST) (10%)) */}
                                    {Array.isArray(totals.taxBreakdown) &&
                                        totals.taxBreakdown.map((tx, txIdx) => (
                                            <div key={tx.taxid || txIdx} className="cfd-summary-line tax">
                                                <span>
                                                    {tx.taxname || tx.name || t.taxes}{" "}
                                                    {tx.taxrate != null || tx.rate != null ? (
                                                        <span className="cfd-summary-rate">
                                                            ({tx.isPct === false ? formatMoney(tx.taxrate ?? tx.rate) : `${tx.taxrate ?? tx.rate}%`})
                                                        </span>
                                                    ) : null}
                                                </span>
                                                <span>{formatMoney(tx.taxamount || tx.amount || 0)}</span>
                                            </div>
                                        ))}

                                    {/* After Tax Charges (e.g. Duty Charge (A$4.48)) */}
                                    {Array.isArray(totals.afterTaxCharges) &&
                                        totals.afterTaxCharges.map((c, idx) => (
                                            <div key={c.id || idx} className="cfd-summary-line fee">
                                                <span>
                                                    {c.name}{" "}
                                                    {c.val != null && c.val !== "" ? (
                                                        <span className="cfd-summary-rate">
                                                            ({c.chargetype === "percentage" ? `${c.val}%` : formatMoney(c.val)})
                                                        </span>
                                                    ) : null}
                                                </span>
                                                <span>{formatMoney(c.amount)}</span>
                                            </div>
                                        ))}

                                    {/* Fallback Charges line if before/after charges are not arrays */}
                                    {(!Array.isArray(totals.beforeTaxCharges) || totals.beforeTaxCharges.length === 0) &&
                                        (!Array.isArray(totals.afterTaxCharges) || totals.afterTaxCharges.length === 0) &&
                                        ((totals.serviceCharges || 0) + (totals.deliveryCharges || 0) > 0) && (
                                            <div className="cfd-summary-line fee">
                                                <span>{t.charges}</span>
                                                <span>{formatMoney((totals.serviceCharges || 0) + (totals.deliveryCharges || 0))}</span>
                                            </div>
                                        )}

                                    {/* Round Off Line (e.g. Round Off (round up) + A$0.01) */}
                                    {((totals.roundoff && totals.roundoff.status) || (totals.roundedAmount != null && totals.roundedAmount !== 0)) && (() => {
                                        const roVal = Number(totals.roundoff?.roundedAmount ?? totals.roundedAmount ?? 0);
                                        if (!roVal && (!totals.roundoff || !totals.roundoff.status)) return null;
                                        const roSign = roVal > 0 ? "+ " : roVal < 0 ? "- " : "";
                                        const label = totals.roundoff?.displayLabel || totals.roundoff?.roundtype;
                                        return (
                                            <div className="cfd-summary-line roundoff">
                                                <span>
                                                    {t.roundoff}{" "}
                                                    {label ? <span className="cfd-summary-rate">({label})</span> : null}
                                                </span>
                                                <span>{`${roSign}${formatMoney(Math.abs(roVal))}`}</span>
                                            </div>
                                        );
                                    })()}

                                    <div className="cfd-grand-total-row">
                                        <span className="cfd-total-label">{t.grandtotal}</span>
                                        <span className="cfd-total-amount">{formatMoney(totals.grandTotal)}</span>
                                    </div>
                                    {(Number(totals.giftCardPaid || 0) > 0 || Number(totals.walletPaid || 0) > 0) && (
                                        <div className="cfd-split-pay-box">
                                            {Number(totals.giftCardPaid || 0) > 0 && (
                                                <div className="cfd-summary-line savings">
                                                    <span>{t.giftcardpaid}</span>
                                                    <span className="cfd-savings-val">- {formatMoney(totals.giftCardPaid)}</span>
                                                </div>
                                            )}
                                            {Number(totals.walletPaid || 0) > 0 && (
                                                <div className="cfd-summary-line savings">
                                                    <span>{t.walletpaid}</span>
                                                    <span className="cfd-savings-val">- {formatMoney(totals.walletPaid)}</span>
                                                </div>
                                            )}
                                            <div className="cfd-summary-line remaining-pay">
                                                <span>{t.posremainingtopay || t.balancedue}</span>
                                                <span>
                                                    {formatMoney(
                                                        totals.remainingDue != null
                                                            ? totals.remainingDue
                                                            : Math.max(0, Number(totals.grandTotal || 0) - Number(totals.giftCardPaid || 0) - Number(totals.walletPaid || 0))
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* When state is PAYMENT: Checkout payment prompt */}
                                {displayState.state === "PAYMENT" && (() => {
                                    const isCashPayment = displayState.paymentInfo?.method === "cash";
                                    const isGiftCardOnly = displayState.paymentInfo?.method === "giftcard";
                                    const methodChipLabel = isGiftCardOnly
                                        ? t.giftcards
                                        : isCashPayment
                                            ? (t.pospaymentcash || t.cash)
                                            : (displayState.paymentInfo?.providerLabel ||
                                                (displayState.paymentInfo?.provider
                                                    ? String(displayState.paymentInfo.provider).toUpperCase()
                                                    : ""));

                                    return (
                                        <div className="cfd-payment-section">
                                            <div className="cfd-payment-method-box">
                                                {methodChipLabel ? (
                                                    <div className="cfd-method-chip">
                                                        {isGiftCardOnly ? (
                                                            <CardGiftcardIcon fontSize="small" />
                                                        ) : isCashPayment ? (
                                                            <AttachMoneyIcon fontSize="small" />
                                                        ) : displayState.paymentInfo?.qrCodeDataUrl ? (
                                                            <QrCode2Icon fontSize="small" />
                                                        ) : (
                                                            <CreditCardIcon fontSize="small" />
                                                        )}
                                                        <span>{methodChipLabel}</span>
                                                    </div>
                                                ) : null}

                                                {isCashPayment && (
                                                    <div className="cfd-cash-breakdown">
                                                        {displayState.paymentInfo?.tenderedAmount > 0 && (
                                                            <div className="cfd-cash-line">
                                                                <span>{t.cashtendered}:</span>
                                                                <span>{formatMoney(displayState.paymentInfo.tenderedAmount)}</span>
                                                            </div>
                                                        )}
                                                        {displayState.paymentInfo?.changeDue != null && (
                                                            <div className="cfd-cash-line change-highlight">
                                                                <span>{t.changedue}:</span>
                                                                <span className="change-val">
                                                                    {formatMoney(displayState.paymentInfo.changeDue)}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {!isCashPayment && !isGiftCardOnly &&
                                                    (displayState.paymentInfo?.qrCodeDataUrl ? (
                                                        <div className="cfd-live-qr-card">
                                                            <div className="cfd-live-qr-img-wrap">
                                                                <img
                                                                    src={displayState.paymentInfo.qrCodeDataUrl}
                                                                    alt={t.scanqrtopay || t.scanforpayment}
                                                                />
                                                            </div>
                                                            <div className="cfd-live-qr-meta">
                                                                <strong>{t.scanqrtopay || t.scanforpayment}</strong>
                                                                <span className="cfd-live-qr-amount">
                                                                    {formatMoney(totals.remainingDue != null ? totals.remainingDue : totals.grandTotal)}
                                                                </span>
                                                                {displayState.paymentInfo?.orderNo ? (
                                                                    <span className="cfd-live-qr-order">
                                                                        {t.orderno}: #{displayState.paymentInfo.orderNo}
                                                                    </span>
                                                                ) : null}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="cfd-qr-prompt-box">
                                                            <QrCode2Icon className="qr-watermark-icon" />
                                                            <p>
                                                                {displayState.paymentInfo?.provider
                                                                    ? (t.waitingforpayment || t.scanqrtopay || t.scanforpayment)
                                                                    : t.scanforpayment}
                                                            </p>
                                                        </div>
                                                    ))}
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        </section>
                    </>
                ) : (
                    /* IDLE Welcome Screen */
                    <div className="cfd-empty-cart-welcome">
                        <div className="cfd-welcome-icon-box">
                            <ShoppingBagIcon className="bag-icon" />
                        </div>
                        <h2>{t.welcomegreeting}</h2>
                        <p>{t.waitingforitems}</p>
                        <div className="cfd-brand-motto-pill">
                            <RestaurantIcon fontSize="small" />
                            <span>{branchData?.address || softwareName}</span>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

export default PublicCustomerDisplay;