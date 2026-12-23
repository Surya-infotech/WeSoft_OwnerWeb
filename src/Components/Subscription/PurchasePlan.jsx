import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { CheckCircle } from '@mui/icons-material';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import ExtensionOutlinedIcon from '@mui/icons-material/ExtensionOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useRazorpay } from 'react-razorpay';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import LoadingSpinner from '../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../Pages/Custom/WarningModal';
import "../../Scss/Components/Subscription/purchaseplan.scss";
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { formatCurrencyWithConfig, formatDuration, getModuleDefs } from '../../utils/PlanUtils';
import { invalidateSubscriptionModulesCache } from '../../Hooks/useSubscriptionModules';

const RAZORPAY_METHOD_ID = 'razorpay';
const RAZORPAY_METHOD_NAME = 'Razorpay';

const isRazorpayScriptLoaded = () =>
    typeof window !== 'undefined' && 'Razorpay' in window;

const planHasDiscount = (plan) => {
    const discount = Number(plan?.discount);
    return Boolean(plan?.isdiscount && Number.isFinite(discount) && discount > 0);
};

const getPlanPricing = (plan) => {
    const originalPrice = Number(plan?.price) || 0;
    const discountAmount = planHasDiscount(plan)
        ? plan.discounttype === 'percentage'
            ? (originalPrice * Number(plan.discount)) / 100
            : Number(plan.discount)
        : 0;
    const priceAfterDiscount = originalPrice - discountAmount;
    const totalTaxAmount =
        plan?.taxes?.length > 0
            ? plan.taxes.reduce((sum, tax) => {
                const taxAmount =
                    tax.taxtype === 'percentage'
                        ? (priceAfterDiscount * tax.price) / 100
                        : tax.price;
                return sum + taxAmount;
            }, 0)
            : 0;
    return {
        originalPrice,
        discountAmount,
        priceAfterDiscount,
        finalPrice: priceAfterDiscount,
        totalTaxAmount,
        finalTotal: priceAfterDiscount + totalTaxAmount,
        hasDiscount: discountAmount > 0,
    };
};

const formatTaxPrice = (price, taxtype, currency) => {
    if (!price && price !== 0) return price;
    if (taxtype === 'percentage') return `${price}%`;
    if (taxtype === 'fixed' && currency) return formatCurrencyWithConfig(price, currency);
    return price;
};


const PurchasePlan = () => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { planId } = useParams();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [plan, setPlan] = useState(null);
    const [allPlans, setAllPlans] = useState([]);
    const [addons, setAddons] = useState([]);
    const [selectedAddonQuantities, setSelectedAddonQuantities] = useState({});
    const [currency, setCurrency] = useState(null);
    const [paymentGateways, setPaymentGateways] = useState([]);
    const [paypalConfig, setPaypalConfig] = useState(null);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
    const [coupons, setCoupons] = useState([]);
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponInputCode, setCouponInputCode] = useState('');
    const [isCouponLoading, setIsCouponLoading] = useState(false);
    const [showCouponModal, setShowCouponModal] = useState(false);
    const [isPurchasing, setIsPurchasing] = useState(false);
    const [referralPointsInput, setReferralPointsInput] = useState('');
    const [referralData, setReferralData] = useState({
        pointsPerReferral: 0,
        conversionRate: 0,
        totalreferralpoint: 0,
        redeemedpoint: 0,
        referralpoint: 0,
    });
    const token = localStorage.getItem(tokenname);
    const stripeVerificationStartedRef = useRef(false);

    const { Razorpay: RazorpayConstructor, isLoading: razorpayLoading } = useRazorpay();
    const razorpayScriptReady = isRazorpayScriptLoaded();
    const isRazorpayActive =
        selectedPaymentMethod?.id === RAZORPAY_METHOD_ID ||
        selectedPaymentMethod?.paymentmethodname === RAZORPAY_METHOD_NAME;
    const razorpayNotReady =
        isRazorpayActive &&
        razorpayLoading &&
        !razorpayScriptReady;

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.purchaseplan) document.title = translations.purchaseplan + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchPlanAndAddons = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setLoading(true);
                const [plansResponse, addonsResponse, gatewaysResponse] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Subscription/GetPlans_landingpage`, {
                        method: "GET",
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    }),
                    fetch(`${adminPanelBackendPath}/Subscription/GetAddons`, {
                        method: "GET",
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    }).catch(() => null),
                    fetch(`${adminPanelBackendPath}/Subscription/GetPaymentGateways`, {
                        method: "GET",
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    }).catch(() => null),
                ]);

                const data = await plansResponse.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (plansResponse.ok) {
                    const plansData = data.plans || data || [];
                    const paidPlans = plansData.filter(p => p.plantype === 'paid');
                    setAllPlans(paidPlans);
                    setCurrency(data.currency || null);

                    if (planId) {
                        const foundPlan = paidPlans.find(p => (p._id === planId || p.id === planId || p.planid === planId));
                        if (foundPlan) {
                            setPlan(foundPlan);
                        } else if (paidPlans.length > 0) {
                            setPlan(paidPlans[0]);
                        } else {
                            setWarningMessage(translations.plannotfound);
                            setShowWarning(true);
                        }
                    } else if (paidPlans.length > 0) {
                        setPlan(paidPlans[0]);
                    }
                } else {
                    const errorMessages = {
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                }

                if (addonsResponse && addonsResponse.ok) {
                    const addonData = await addonsResponse.json();
                    if (!HandleUnauthorized(addonData, logoutUser, navigate)) {
                        const allAddons = addonData.addons || (Array.isArray(addonData) ? addonData : []);
                        setAddons(allAddons);
                    }
                }

                if (gatewaysResponse && gatewaysResponse.ok) {
                    const gwData = await gatewaysResponse.json();
                    if (!HandleUnauthorized(gwData, logoutUser, navigate)) {
                        const activeGateways = gwData.gateways || [];
                        setPaymentGateways(activeGateways);
                        if (gwData.paypal) {
                            setPaypalConfig(gwData.paypal);
                        }
                        if (activeGateways.length > 0) {
                            setSelectedPaymentMethod(activeGateways[0]);
                        } else {
                            setSelectedPaymentMethod(null);
                        }
                    }
                } else {
                    setPaymentGateways([]);
                    setSelectedPaymentMethod(null);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchPlanAndAddons();
    }, [navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations, planId]);

    useEffect(() => {
        setIsPurchasing(false);
        setShowWarning(false);
    }, [location.key]);

    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const stripeSessionId = searchParams.get('session_id');
        const stripeStatus = searchParams.get('stripe_status');

        if (!stripeStatus) return;

        if (stripeStatus === 'cancel') {
            sessionStorage.removeItem('stripe_checkout_payload');
            setWarningMessage(translations.paymentcancelled);
            setShowWarning(true);
            navigate(location.pathname, { replace: true });
            return;
        }

        if (stripeStatus === 'success' && stripeSessionId) {
            // Prevent multiple executions caused by re-renders, state changes, or React StrictMode
            if (stripeVerificationStartedRef.current) return;
            stripeVerificationStartedRef.current = true;

            const sessionVerifiedKey = `stripe_verified_${stripeSessionId}`;
            if (sessionStorage.getItem(sessionVerifiedKey)) {
                navigate('/System/Subscription', { replace: true });
                return;
            }
            sessionStorage.setItem(sessionVerifiedKey, 'processing');

            // Immediately clear query params from browser URL so re-renders cannot re-trigger
            window.history.replaceState({}, document.title, window.location.pathname);

            const verifyStripePayment = async () => {
                if (!CheckToken(token, logoutUser, navigate)) return;
                try {
                    setIsPurchasing(true);
                    let storedPayload = {};
                    try {
                        storedPayload = JSON.parse(sessionStorage.getItem('stripe_checkout_payload') || '{}');
                    } catch {
                        storedPayload = {};
                    }

                    const effectivePlanId = planId || storedPayload.planId;
                    const effectiveOwnerId = ownerId || storedPayload.ownerId;

                    const verifyRes = await fetch(`${adminPanelBackendPath}/Subscription/VerifyStripePayment`, {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                        body: JSON.stringify({
                            sessionId: stripeSessionId,
                            ownerId: effectiveOwnerId,
                            planId: effectivePlanId,
                            ...storedPayload,
                        }),
                    });

                    const verifyData = await verifyRes.json();
                    sessionStorage.removeItem('stripe_checkout_payload');
                    if (HandleUnauthorized(verifyData, logoutUser, navigate)) return;

                    if (verifyRes.ok) {
                        sessionStorage.setItem(sessionVerifiedKey, 'completed');
                        invalidateSubscriptionModulesCache();
                        navigate('/System/Subscription', {
                            replace: true,
                            state: { message: translations.planpurchasedsuccessfully },
                        });
                    } else {
                        sessionStorage.removeItem(sessionVerifiedKey);
                        stripeVerificationStartedRef.current = false;
                        setWarningMessage(verifyData.message || translations.paymentFailed);
                        setShowWarning(true);
                    }
                } catch {
                    sessionStorage.removeItem('stripe_checkout_payload');
                    sessionStorage.removeItem(sessionVerifiedKey);
                    stripeVerificationStartedRef.current = false;
                    setWarningMessage(translations.servererror);
                    setShowWarning(true);
                } finally {
                    setIsPurchasing(false);
                }
            };

            verifyStripePayment();
        }
    }, [location.search, location.pathname, token, ownerId, planId, adminPanelBackendPath, translations, navigate, logoutUser]);

    useEffect(() => {
        const fetchReferralDetails = async () => {
            if (!ownerId) return;
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(
                    `${adminPanelBackendPath}/Subscription/GetReferralDetails/${ownerId}`,
                    {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                    },
                );
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    setReferralData({
                        pointsPerReferral: data.pointsPerReferral ?? 0,
                        conversionRate: data.conversionrate ?? 0,
                        totalreferralpoint: data.totalreferralpoint ?? 0,
                        redeemedpoint: data.redeemedpoint ?? 0,
                        referralpoint: data.referralpoint ?? 0,
                    });
                }
            } catch {
                // Keep purchase flow uninterrupted if referral info fails.
            }
        };

        fetchReferralDetails();
    }, [token, ownerId, adminPanelBackendPath, logoutUser, navigate]);

    const handleBack = () => {
        navigate('/System/PlanList');
    };

    const currencyName = currency?.currency;
    const formatMoney = (value) => formatCurrencyWithConfig(value ?? 0, currency);
    const planPricing = useMemo(() => (plan ? getPlanPricing(plan) : null), [plan]);
    const moduleDefs = useMemo(() => getModuleDefs(translations), [translations]);

    const sortedPlans = useMemo(() => {
        if (!allPlans || allPlans.length === 0) return [];

        return [...allPlans].sort((a, b) => {
            const durationRank = { month: 1, year: 2, week: 3, day: 4 };
            const durA = durationRank[a.duration?.toLowerCase()] || 99;
            const durB = durationRank[b.duration?.toLowerCase()] || 99;

            if (durA !== durB) {
                return durA - durB;
            }

            const sortA = Number(a.sortorder) || 0;
            const sortB = Number(b.sortorder) || 0;
            return sortA - sortB;
        });
    }, [allPlans]);

    const availableAddonsForPlan = useMemo(() => {
        if (!plan || !addons || addons.length === 0) return [];
        const planDuration = (plan.duration || '').toLowerCase();
        return addons.filter(addon => {
            const isStatusActive = addon.status === undefined || addon.status === null || addon.status === true;
            if (!isStatusActive) return false;
            const addonDur = (addon.duration || '').toLowerCase();
            if (planDuration === 'month') {
                return addonDur === 'month' || addonDur === 'months';
            }
            if (planDuration === 'year') {
                return addonDur === 'year' || addonDur === 'years';
            }
            return addonDur === planDuration;
        }).sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    }, [plan, addons]);

    useEffect(() => {
        setSelectedAddonQuantities(prev => {
            const validIds = new Set(availableAddonsForPlan.map(a => String(a._id || a.id || a.addonid)));
            const next = {};
            Object.keys(prev).forEach(id => {
                if (validIds.has(String(id))) {
                    next[id] = prev[id];
                }
            });
            return next;
        });
    }, [availableAddonsForPlan]);

    const selectedAddonsList = useMemo(() => {
        return availableAddonsForPlan
            .filter(a => {
                const id = a._id || a.id || a.addonid;
                return Boolean(selectedAddonQuantities[id]);
            })
            .map(a => {
                const id = a._id || a.id || a.addonid;
                const isLimit = a.addontype === 'limit';
                const quantity = isLimit ? (selectedAddonQuantities[id] || 1) : 1;
                const price = Number(a.price) || 0;
                return {
                    ...a,
                    quantity,
                    totalPrice: price * quantity,
                };
            });
    }, [availableAddonsForPlan, selectedAddonQuantities]);

    const addonTotalAmount = useMemo(() => {
        return selectedAddonsList.reduce((sum, a) => sum + (a.totalPrice || 0), 0);
    }, [selectedAddonsList]);

    const toggleAddonSelection = (addonId) => {
        setSelectedAddonQuantities(prev => {
            const next = { ...prev };
            if (next[addonId]) {
                delete next[addonId];
            } else {
                next[addonId] = 1;
            }
            return next;
        });
    };

    const updateAddonQuantity = (addonId, newQty) => {
        const parsed = parseInt(newQty, 10);
        setSelectedAddonQuantities(prev => {
            const next = { ...prev };
            if (isNaN(parsed) || parsed <= 0) {
                delete next[addonId];
            } else {
                next[addonId] = Math.min(Math.max(parsed, 1), 999);
            }
            return next;
        });
    };

    const visibleCoupons = useMemo(() => {
        return coupons.filter((c) => {
            if (!c.showonfrontend) return false;
            if (c.status === false) return false;
            if (
                c.couponlimittype === 'limited' &&
                Number(c.couponlimit) > 0 &&
                Number(c.usedcount || 0) >= Number(c.couponlimit)
            ) {
                return false;
            }
            return true;
        });
    }, [coupons]);

    const basePriceWithAddons = useMemo(() => {
        if (!planPricing) return 0;
        return (planPricing.priceAfterDiscount ?? 0) + addonTotalAmount;
    }, [planPricing, addonTotalAmount]);

    const couponDiscountAmount = useMemo(() => {
        if (!appliedCoupon || !planPricing) return 0;
        const base = basePriceWithAddons;
        const amount =
            Number(appliedCoupon.couponamount ?? appliedCoupon.discount ?? 0) || 0;
        const type = String(appliedCoupon.coupontype || appliedCoupon.discounttype || '').toLowerCase();
        if (!base || !amount) return 0;
        if (type === 'percentage') return (base * amount) / 100;
        return Math.min(amount, base);
    }, [appliedCoupon, planPricing, basePriceWithAddons]);

    const subtotalAfterCoupon = useMemo(() => {
        if (!planPricing) return 0;
        return Math.max(basePriceWithAddons - couponDiscountAmount, 0);
    }, [planPricing, basePriceWithAddons, couponDiscountAmount]);

    const conversionRateValue = useMemo(() => {
        const value = Number(referralData.conversionRate);
        return Number.isFinite(value) && value > 0 ? value : 0;
    }, [referralData.conversionRate]);

    const availableReferralPoints = useMemo(() => {
        const value = Number(referralData.referralpoint);
        return Number.isFinite(value) && value > 0 ? value : 0;
    }, [referralData.referralpoint]);

    const maxPointsByAmount = useMemo(() => {
        if (!conversionRateValue || subtotalAfterCoupon <= 0) return 0;
        return Math.floor(subtotalAfterCoupon * conversionRateValue);
    }, [subtotalAfterCoupon, conversionRateValue]);

    const maxReferralPointsApplicable = useMemo(() => {
        if (!availableReferralPoints || !maxPointsByAmount) return 0;
        return Math.max(Math.min(availableReferralPoints, maxPointsByAmount), 0);
    }, [availableReferralPoints, maxPointsByAmount]);

    const referralPointsUsed = useMemo(() => {
        const parsed = parseInt(referralPointsInput, 10);
        if (!Number.isFinite(parsed) || parsed <= 0) return 0;
        return Math.min(parsed, maxReferralPointsApplicable);
    }, [referralPointsInput, maxReferralPointsApplicable]);

    const referralDiscountAmount = useMemo(() => {
        if (!conversionRateValue || !referralPointsUsed) return 0;
        return referralPointsUsed / conversionRateValue;
    }, [conversionRateValue, referralPointsUsed]);

    const subtotalAfterAllDiscounts = useMemo(() => {
        if (!planPricing) return 0;
        return Math.max(subtotalAfterCoupon - referralDiscountAmount, 0);
    }, [planPricing, subtotalAfterCoupon, referralDiscountAmount]);

    const totalTaxAfterCoupon = useMemo(() => {
        if (!plan || !plan.taxes || plan.taxes.length === 0) return 0;
        return plan.taxes.reduce((sum, tax) => {
            const taxAmount =
                tax.taxtype === 'percentage'
                    ? (subtotalAfterAllDiscounts * tax.price) / 100
                    : tax.price;
            return sum + taxAmount;
        }, 0);
    }, [plan, subtotalAfterAllDiscounts]);

    const finalTotalAfterCoupon = useMemo(() => {
        if (!planPricing) return 0;
        return subtotalAfterAllDiscounts + totalTaxAfterCoupon;
    }, [subtotalAfterAllDiscounts, totalTaxAfterCoupon, planPricing]);

    useEffect(() => {
        if (!referralPointsInput) return;
        const parsed = parseInt(referralPointsInput, 10);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            setReferralPointsInput('');
            return;
        }
        if (parsed > maxReferralPointsApplicable) {
            setReferralPointsInput(String(maxReferralPointsApplicable));
        }
    }, [referralPointsInput, maxReferralPointsApplicable]);

    const fetchCouponsForPlan = async (activePlan) => {
        if (!activePlan) {
            setCoupons([]);
            setAppliedCoupon(null);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setIsCouponLoading(true);
            const response = await fetch(
                `${adminPanelBackendPath}/Subscription/GetCouponsByPlan/${activePlan.planid}`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                },
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                const list = data.coupons || data || [];
                setCoupons(Array.isArray(list) ? list : []);
                setAppliedCoupon(null);
                setCouponInputCode('');
            } else {
                setCoupons([]);
                setAppliedCoupon(null);
                setCouponInputCode('');
            }
        } catch {
            setCoupons([]);
            setAppliedCoupon(null);
            setCouponInputCode('');
        } finally {
            setIsCouponLoading(false);
        }
    };

    const handleApplyCouponCode = () => {
        if (!couponInputCode || !couponInputCode.trim()) return;
        const codeToFind = couponInputCode.trim().toLowerCase();
        const found = coupons.find(
            (c) =>
                (c.couponcode && c.couponcode.toLowerCase() === codeToFind) ||
                (c.code && c.code.toLowerCase() === codeToFind)
        );
        if (found) {
            if (
                found.status === false ||
                (found.couponlimittype === 'limited' &&
                    Number(found.couponlimit) > 0 &&
                    Number(found.usedcount || 0) >= Number(found.couponlimit))
            ) {
                setWarningMessage(translations.couponlimitreached || translations.invalidcouponcode);
                setShowWarning(true);
                return;
            }
            setAppliedCoupon(found);
        } else {
            setWarningMessage(translations.invalidcouponcode);
            setShowWarning(true);
        }
    };

    const handleRemoveCouponCode = () => {
        setAppliedCoupon(null);
        setCouponInputCode('');
    };

    useEffect(() => {
        // Whenever the active plan changes (including first load after refresh),
        // fetch coupons for that plan so the coupon list stays in sync.
        fetchCouponsForPlan(plan);
    }, [plan]);

    const getCheckoutPayload = () => ({
        coupondiscountamount: Number(couponDiscountAmount) || 0,
        couponid: appliedCoupon ? (appliedCoupon.couponid ?? appliedCoupon._id) : null,
        couponcode: appliedCoupon ? (appliedCoupon.couponcode || appliedCoupon.code) : null,
        referralpointused: Number(referralPointsUsed) || 0,
        referraldiscountamount: Number(referralDiscountAmount) || 0,
        addons: selectedAddonsList.map(a => ({
            addonid: a._id || a.id || a.addonid,
            quantity: a.quantity || 1
        })),
        addonids: selectedAddonsList.map(a => a._id || a.id || a.addonid),
    });

    const completePurchase = async (payload) => {
        const isRazorpayOrder = Boolean(payload.razorpay_order_id);
        const url = isRazorpayOrder
            ? `${adminPanelBackendPath}/Subscription/VerifyRazorpayPayment`
            : `${adminPanelBackendPath}/Subscription/PurchasePlan/${ownerId}`;
        const response = await fetch(url, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (HandleUnauthorized(data, logoutUser, navigate)) return false;
        if (response.ok) {
            invalidateSubscriptionModulesCache();
            navigate(`/System/Subscription`, { state: { message: translations.planpurchasedsuccessfully } });
            return true;
        }
        const errorMessages = {
            "Owner not found": translations.ownernotfound,
            "Plan not found": translations.plannotfound,
            "Misc setting not found": translations.miscsettingnotfound,
            "Payment method is required": translations.paymentmethodisrequired,
            "Payment verification failed": translations.paymentverificationfailed || translations.paymentFailed,
        };
        setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
        setShowWarning(true);
        return false;
    };

    useEffect(() => {
        const isPaypalSelected =
            selectedPaymentMethod?.id === 'paypal' ||
            selectedPaymentMethod?.name?.toLowerCase() === 'paypal';
        if (!isPaypalSelected || !paypalConfig?.client_id) return;

        let isMounted = true;
        const paypalCurrency = paypalConfig.currency || 'USD';
        const scriptId = 'paypal-js-sdk-script';

        const renderButtons = () => {
            const container = document.getElementById('paypal-button-container');
            if (!container || !window.paypal || !window.paypal.Buttons) return;
            container.innerHTML = '';
            try {
                window.paypal.Buttons({
                    style: {
                        layout: 'vertical',
                        color: 'gold',
                        shape: 'rect',
                        label: 'pay',
                        height: 44,
                    },
                    createOrder: async () => {
                        if (!CheckToken(token, logoutUser, navigate)) throw new Error('Unauthorized');
                        const planId = plan?._id || plan?.id || plan?.planid;
                        if (!planId) throw new Error('Plan not selected');
                        const checkoutPayload = getCheckoutPayload();
                        const res = await fetch(`${adminPanelBackendPath}/Subscription/CreatePaypalOrder/${ownerId}/${planId}`, {
                            method: 'POST',
                            headers: {
                                Authorization: `Bearer ${token}`,
                                'Content-Type': 'application/json',
                                'x-user': 'admin',
                            },
                            body: JSON.stringify(checkoutPayload),
                        });
                        const data = await res.json();
                        if (HandleUnauthorized(data, logoutUser, navigate)) {
                            throw new Error('Unauthorized');
                        }
                        if (!res.ok || !data.orderId) {
                            setWarningMessage(data.message || translations.servererror);
                            setShowWarning(true);
                            throw new Error(data.message || translations.failedcreatepaypalorder);
                        }
                        return data.orderId;
                    },
                    onApprove: async (data) => {
                        try {
                            setIsPurchasing(true);
                            const planId = plan?._id || plan?.id || plan?.planid;
                            const checkoutPayload = getCheckoutPayload();
                            const verifyRes = await fetch(`${adminPanelBackendPath}/Subscription/VerifyPaypalPayment`, {
                                method: 'POST',
                                headers: {
                                    Authorization: `Bearer ${token}`,
                                    'Content-Type': 'application/json',
                                    'x-user': 'admin',
                                },
                                body: JSON.stringify({
                                    orderId: data.orderID,
                                    ownerId,
                                    planId,
                                    ...checkoutPayload,
                                }),
                            });
                            const verifyData = await verifyRes.json();
                            if (HandleUnauthorized(verifyData, logoutUser, navigate)) return;
                            if (verifyRes.ok) {
                                invalidateSubscriptionModulesCache();
                                navigate(`/System/Subscription`, { state: { message: translations.planpurchasedsuccessfully } });
                            } else {
                                setWarningMessage(verifyData.message || translations.paymentFailed);
                                setShowWarning(true);
                            }
                        } catch {
                            setWarningMessage(translations.servererror);
                            setShowWarning(true);
                        } finally {
                            setIsPurchasing(false);
                        }
                    },
                    onError: (err) => {
                        console.error('PayPal button error:', err);
                        setWarningMessage(translations.paymentFailed);
                        setShowWarning(true);
                    },
                }).render('#paypal-button-container');
            } catch (e) {
                console.error('PayPal render error:', e);
            }
        };

        if (window.paypal && window.paypal.Buttons) {
            renderButtons();
            return;
        }

        let script = document.getElementById(scriptId);
        if (!script) {
            script = document.createElement('script');
            script.id = scriptId;
            script.src = `https://www.paypal.com/sdk/js?client-id=${paypalConfig.client_id}&currency=${paypalCurrency}`;
            script.async = true;
            script.onload = () => {
                if (isMounted) renderButtons();
            };
            script.onerror = () => {
                console.error('Failed to load PayPal SDK script');
            };
            document.body.appendChild(script);
        } else {
            script.addEventListener('load', renderButtons);
        }

        return () => {
            isMounted = false;
            const container = document.getElementById('paypal-button-container');
            if (container) container.innerHTML = '';
        };
    }, [selectedPaymentMethod, paypalConfig, plan, appliedCoupon, referralPointsUsed, selectedAddonQuantities, token, ownerId, adminPanelBackendPath, translations, navigate, logoutUser]);

    const handlePurchase = async () => {
        if (!plan) {
            setWarningMessage(translations.plannotselected);
            setShowWarning(true);
            return;
        }

        if (!selectedPaymentMethod) {
            setWarningMessage(translations.paymentmethodnotselected);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        const planId = plan._id || plan.id || plan.planid;
        if (!planId) {
            setWarningMessage(translations.plannotfound);
            setShowWarning(true);
            return;
        }
        const checkoutPayload = getCheckoutPayload();
        const totalAmount = finalTotalAfterCoupon || planPricing?.finalTotal || 0;
        const totalAmountPaise = Math.round(Number(totalAmount) * 100);
        const activePaymentMethod = selectedPaymentMethod;
        const paymentmethodname = activePaymentMethod.name || activePaymentMethod.paymentmethodname || activePaymentMethod.id;
        const isRazorpay =
            activePaymentMethod.id === 'razorpay' ||
            activePaymentMethod._id === RAZORPAY_METHOD_ID ||
            paymentmethodname?.toLowerCase() === 'razorpay';
        const isPaypal =
            activePaymentMethod.id === 'paypal' ||
            activePaymentMethod._id === 'paypal' ||
            paymentmethodname?.toLowerCase() === 'paypal';
        const isStripe =
            activePaymentMethod.id === 'stripe' ||
            activePaymentMethod._id === 'stripe' ||
            paymentmethodname?.toLowerCase() === 'stripe';

        if (isStripe) {
            try {
                setIsPurchasing(true);
                const sessionRes = await fetch(`${adminPanelBackendPath}/Subscription/CreateStripeSession/${ownerId}/${planId}`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    body: JSON.stringify({
                        ...checkoutPayload,
                        returnUrl: `${window.location.origin}/System/PurchasePlan/${planId}`
                    }),
                });
                const sessionData = await sessionRes.json();
                if (HandleUnauthorized(sessionData, logoutUser, navigate)) {
                    setIsPurchasing(false);
                    return;
                }
                if (!sessionRes.ok || !sessionData?.sessionUrl) {
                    setWarningMessage(sessionData?.message || translations.servererror);
                    setShowWarning(true);
                    setIsPurchasing(false);
                    return;
                }

                sessionStorage.setItem('stripe_checkout_payload', JSON.stringify({
                    ownerId,
                    planId,
                    ...checkoutPayload,
                }));

                window.location.href = sessionData.sessionUrl;
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setIsPurchasing(false);
            }
            return;
        }

        if (isPaypal) {
            try {
                setIsPurchasing(true);
                const orderRes = await fetch(`${adminPanelBackendPath}/Subscription/CreatePaypalOrder/${ownerId}/${planId}`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    body: JSON.stringify(checkoutPayload),
                });
                const orderData = await orderRes.json();
                if (HandleUnauthorized(orderData, logoutUser, navigate)) {
                    setIsPurchasing(false);
                    return;
                }
                if (!orderRes.ok || !orderData?.orderId) {
                    setWarningMessage(orderData?.message || translations.servererror);
                    setShowWarning(true);
                    setIsPurchasing(false);
                    return;
                }
                if (orderData.approvalUrl) {
                    const popup = window.open(orderData.approvalUrl, "PayPalCheckout", "width=550,height=700,top=100,left=200");
                    const checkPopup = setInterval(async () => {
                        if (popup && popup.closed) {
                            clearInterval(checkPopup);
                            try {
                                const verifyRes = await fetch(`${adminPanelBackendPath}/Subscription/VerifyPaypalPayment`, {
                                    method: "POST",
                                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                                    body: JSON.stringify({
                                        orderId: orderData.orderId,
                                        ownerId,
                                        planId,
                                        ...checkoutPayload,
                                    }),
                                });
                                const verifyData = await verifyRes.json();
                                if (verifyRes.ok) {
                                    invalidateSubscriptionModulesCache();
                                    navigate(`/System/Subscription`, { state: { message: translations.planpurchasedsuccessfully } });
                                } else {
                                    setWarningMessage(verifyData.message || translations.paymentFailed);
                                    setShowWarning(true);
                                    setIsPurchasing(false);
                                }
                            } catch {
                                setIsPurchasing(false);
                            }
                        }
                    }, 1500);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setIsPurchasing(false);
            }
            return;
        }

        if (isRazorpay) {
            if (!RazorpayConstructor && !razorpayScriptReady) {
                setWarningMessage(translations.loadingRazorpay);
                setShowWarning(true);
                return;
            }
            try {
                setIsPurchasing(true);
                const orderRes = await fetch(`${adminPanelBackendPath}/Subscription/CreateRazorpayOrder/${ownerId}/${planId}`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    body: JSON.stringify(checkoutPayload),
                });
                const orderData = await orderRes.json();
                if (HandleUnauthorized(orderData, logoutUser, navigate)) {
                    setIsPurchasing(false);
                    return;
                }
                if (!orderRes.ok || !orderData?.orderId) {
                    setWarningMessage(orderData?.message || translations.servererror);
                    setShowWarning(true);
                    setIsPurchasing(false);
                    return;
                }
                const activeKey = orderData.key || orderData.key_id || selectedPaymentMethod?.key_id;
                if (!activeKey) {
                    setWarningMessage(translations.razorpayNotConfigured);
                    setShowWarning(true);
                    setIsPurchasing(false);
                    return;
                }
                const currencyCode = orderData.currency || 'INR';
                const amountInPaise = orderData.amount ?? totalAmountPaise;
                const options = {
                    key: activeKey,
                    order_id: orderData.orderId,
                    amount: amountInPaise,
                    currency: currencyCode,
                    name: 'SavoryOps',
                    description: plan.planname ? `${translations.subscription}: ${plan.planname}` : translations.subscriptionplan,
                    handler: async (response) => {
                        try {
                            setIsPurchasing(true);
                            const success = await completePurchase({
                                planId,
                                ownerId,
                                paymentmethodname: RAZORPAY_METHOD_NAME,
                                transactionid: response.razorpay_payment_id,
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                                coupondiscountamount: checkoutPayload.coupondiscountamount,
                                couponid: checkoutPayload.couponid,
                                couponcode: checkoutPayload.couponcode,
                                referralpointused: checkoutPayload.referralpointused,
                                referraldiscountamount: checkoutPayload.referraldiscountamount,
                                addons: checkoutPayload.addons,
                                addonids: checkoutPayload.addonids,
                            });
                            if (!success) setIsPurchasing(false);
                        } catch {
                            setWarningMessage(translations.servererror);
                            setShowWarning(true);
                            setIsPurchasing(false);
                        }
                    },
                    modal: {
                        ondismiss: () => setIsPurchasing(false)
                    }
                };
                const RazorpayClass = RazorpayConstructor || window.Razorpay;
                const razorpayInstance = new RazorpayClass(options);
                razorpayInstance.on('payment.failed', () => {
                    setWarningMessage(translations.paymentFailed);
                    setShowWarning(true);
                    setIsPurchasing(false);
                });
                razorpayInstance.open();
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setIsPurchasing(false);
            }
            return;
        }

        try {
            setIsPurchasing(true);
            await completePurchase({
                planId,
                paymentmethodname,
                coupondiscountamount: checkoutPayload.coupondiscountamount,
                couponid: checkoutPayload.couponid,
                couponcode: checkoutPayload.couponcode,
                referralpointused: checkoutPayload.referralpointused,
                referraldiscountamount: checkoutPayload.referraldiscountamount,
                addons: checkoutPayload.addons,
                addonids: checkoutPayload.addonids,
            });
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsPurchasing(false);
        }
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="PurchasePlan-container">
                <div className="purchaseplan-container">
                    <div className="purchaseplan-page-head">
                        <h6 className="purchaseplan-headingname">{translations.purchaseplan}</h6>
                        <button type="button" className="purchaseplan-back" onClick={handleBack}>
                            <ArrowBackIcon className="purchaseplan-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>
                    <div className="purchaseplan-content">
                        {loading ? (
                            <div className="purchaseplan-loading">
                                <LoadingSpinner type="detail" />
                            </div>
                        ) : (
                            <div className="purchaseplan-layout">
                                <div className="plans-sidebar">
                                    <div className="plans-list">
                                        {sortedPlans.map((item) => {
                                            const itemId = item._id || item.id || item.planid;
                                            const currentPlanId = plan?._id || plan?.id || plan?.planid;
                                            const isSelected = itemId === currentPlanId;
                                            const isPopular = Boolean(item.ispopular);
                                            const itemPricing = getPlanPricing(item);

                                            return (
                                                <button
                                                    key={itemId}
                                                    type="button"
                                                    className={`plan-item${isSelected ? ' active' : ''}${isPopular ? ' is-popular' : ''}`}
                                                    onClick={() => {
                                                        if (itemId !== currentPlanId) {
                                                            setPlan(item);
                                                        }
                                                    }}
                                                >
                                                    {isSelected && (
                                                        <CheckCircle
                                                            className="plan-item-check-icon"
                                                            aria-hidden
                                                        />
                                                    )}
                                                    <div className="plan-item-name-row">
                                                        <span className="plan-item-name">
                                                            {item.planname}
                                                        </span>
                                                        {isPopular && (
                                                            <span className="plan-item-popular-badge">
                                                                <StarRoundedIcon
                                                                    className="plan-item-popular-icon"
                                                                    aria-hidden
                                                                />
                                                                {translations.popular}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="plan-item-price-row">
                                                        <span className="plan-item-price">
                                                            {formatMoney(itemPricing.priceAfterDiscount)}
                                                        </span>
                                                        <span className="plan-item-duration">
                                                            / {formatDuration(
                                                                item.durationvalue,
                                                                item.duration,
                                                                translations,
                                                            )}
                                                        </span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {plan ? (
                                    <div className="plan-details">
                                        <div className="plan-card-detail">
                                            <section className="purchaseplan-payment-method">
                                                <h4 className="purchaseplan-section-title">
                                                    {translations.paymentmethod}
                                                </h4>
                                                <div className="purchaseplan-payment-tabs" role="tablist">
                                                    {paymentGateways.length > 0 ? (
                                                        paymentGateways.map((gw) => {
                                                            const isSelected = selectedPaymentMethod?.id === gw.id;
                                                            return (
                                                                <button
                                                                    key={gw.id}
                                                                    type="button"
                                                                    role="tab"
                                                                    aria-selected={isSelected}
                                                                    className={`purchaseplan-payment-tab-btn ${isSelected ? "is-active" : ""}`}
                                                                    onClick={() => setSelectedPaymentMethod(gw)}
                                                                >
                                                                    {gw.id === "razorpay" ? (
                                                                        <span className="gateway-tab-icon razorpay-icon" aria-hidden>
                                                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                                                                <path d="M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.297L11.65 24h4.391l6.395-24zM14.26 10.098L3.389 17.166 1.564 24h9.008l3.688-13.902Z" />
                                                                            </svg>
                                                                        </span>
                                                                    ) : gw.id === "paypal" ? (
                                                                        <span className="gateway-tab-icon paypal-icon" aria-hidden>
                                                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                                                                <path d="M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z" />
                                                                            </svg>
                                                                        </span>
                                                                    ) : gw.id === "stripe" ? (
                                                                        <span className="gateway-tab-icon stripe-icon" aria-hidden="true">
                                                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                                                                <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z" />
                                                                            </svg>
                                                                        </span>
                                                                    ) : (
                                                                        <CreditCardOutlinedIcon className="gateway-tab-icon" />
                                                                    )}
                                                                    <span className="purchaseplan-payment-tab-name">
                                                                        {translations[gw.id] || gw.name}
                                                                    </span>
                                                                </button>
                                                            );
                                                        })
                                                    ) : (
                                                        <div className="purchaseplan-no-gateways">
                                                            {translations.nopaymentgatewayavailable}
                                                        </div>
                                                    )}
                                                </div>
                                            </section>

                                            <section className="purchaseplan-coupons">
                                                <h4 className="purchaseplan-section-title">
                                                    {translations.coupondetails}
                                                </h4>
                                                <div className="purchaseplan-coupons-card">
                                                    <div className="purchaseplan-coupon-input-wrap">
                                                        <input
                                                            type="text"
                                                            className="purchaseplan-coupon-input"
                                                            placeholder={translations.entercouponcode}
                                                            value={
                                                                appliedCoupon
                                                                    ? (appliedCoupon.couponcode || appliedCoupon.code || '').toUpperCase()
                                                                    : couponInputCode
                                                            }
                                                            onChange={(e) => setCouponInputCode(e.target.value)}
                                                            disabled={Boolean(appliedCoupon) || isCouponLoading}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' && !appliedCoupon) {
                                                                    e.preventDefault();
                                                                    handleApplyCouponCode();
                                                                }
                                                            }}
                                                        />
                                                        {appliedCoupon ? (
                                                            <button
                                                                type="button"
                                                                className="purchaseplan-coupon-btn is-remove"
                                                                onClick={handleRemoveCouponCode}
                                                            >
                                                                {translations.remove}
                                                            </button>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                className="purchaseplan-coupon-btn"
                                                                onClick={handleApplyCouponCode}
                                                                disabled={!couponInputCode.trim() || isCouponLoading}
                                                            >
                                                                {translations.apply}
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="purchaseplan-coupon-viewall-btn"
                                                            onClick={() => setShowCouponModal(true)}
                                                        >
                                                            {translations.viewallcoupons}
                                                        </button>
                                                    </div>
                                                    {appliedCoupon && (
                                                        <p className="purchaseplan-coupon-applied-msg">
                                                            ✓ {translations.couponapplied}: {(appliedCoupon.couponcode || appliedCoupon.code).toUpperCase()} (
                                                            {appliedCoupon.coupontype === 'percentage' || appliedCoupon.discounttype === 'percentage'
                                                                ? `${appliedCoupon.couponamount || appliedCoupon.discount}% ${translations.off}`
                                                                : `${formatMoney(appliedCoupon.couponamount || appliedCoupon.discount)} ${translations.off}`}
                                                            )
                                                        </p>
                                                    )}
                                                </div>
                                            </section>

                                            <section className="purchaseplan-referral-points">
                                                <h4 className="purchaseplan-section-title">
                                                    {translations.referralpointdetails}
                                                </h4>
                                                <div className="purchaseplan-referral-card">
                                                    <div className="purchaseplan-referral-grid">
                                                        <div className="purchaseplan-referral-item purchaseplan-referral-item--highlight">
                                                            <span className="purchaseplan-referral-label">
                                                                {translations.availablereferralpoints}
                                                            </span>
                                                            <span className="purchaseplan-referral-value">
                                                                {referralData.referralpoint}
                                                            </span>
                                                        </div>
                                                        <div className="purchaseplan-referral-item">
                                                            <span className="purchaseplan-referral-label">
                                                                {translations.conversionrate}
                                                            </span>
                                                            <span className="purchaseplan-referral-value">
                                                                {`${translations.referralpoints} ${referralData.conversionRate} = ${formatMoney(1)}`}
                                                            </span>
                                                        </div>
                                                        <div className="purchaseplan-referral-input-wrap">
                                                            <label
                                                                htmlFor="referral-points-input"
                                                                className="purchaseplan-referral-input-label"
                                                            >
                                                                {translations.referralpoints}
                                                            </label>
                                                            <input
                                                                id="referral-points-input"
                                                                type="number"
                                                                min={0}
                                                                max={maxReferralPointsApplicable}
                                                                inputMode="numeric"
                                                                className="purchaseplan-referral-input"
                                                                value={referralPointsInput}
                                                                onChange={(e) => {
                                                                    const numeric = e.target.value.replace(/[^\d]/g, '');
                                                                    setReferralPointsInput(numeric);
                                                                }}
                                                                placeholder={translations.enterreferralpoints}
                                                                disabled={!conversionRateValue || maxReferralPointsApplicable <= 0}
                                                            />
                                                            <p className="purchaseplan-referral-input-hint">
                                                                {(translations.maxusablepoints)}: {maxReferralPointsApplicable}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </section>

                                            {availableAddonsForPlan.length > 0 && (
                                                <section className="purchaseplan-addons">
                                                    <div className="purchaseplan-addons-header">
                                                        <h4 className="purchaseplan-section-title">
                                                            {translations.availableaddons}
                                                        </h4>
                                                        <p className="purchaseplan-addons-desc">
                                                            {translations.addondescription}
                                                        </p>
                                                    </div>

                                                    <div className="purchaseplan-addons-grid">
                                                        {availableAddonsForPlan.map((addon) => {
                                                            const addonId = addon._id || addon.id || addon.addonid;
                                                            const quantity = selectedAddonQuantities[addonId] || 0;
                                                            const isSelected = quantity > 0;
                                                            const isLimitAddon = addon.addontype === 'limit';
                                                            const durationText =
                                                                addon.duration && addon.durationvalue
                                                                    ? formatDuration(
                                                                        addon.durationvalue,
                                                                        addon.duration,
                                                                        translations,
                                                                    )
                                                                    : (plan.duration === 'month' ? translations.Month : translations.Year);
                                                            const pageLabel = addon.pagename
                                                                ? translations[addon.pagename] ||
                                                                translations[addon.pagename.toLowerCase()] ||
                                                                addon.pagename
                                                                : '';

                                                            const activeModules =
                                                                !isLimitAddon && addon.modules
                                                                    ? moduleDefs.filter((mod) =>
                                                                        Boolean(addon.modules[mod.key]),
                                                                    )
                                                                    : [];

                                                            const effectiveLimit = Number(addon.pagelimit || 0) * (isSelected ? quantity : 1);
                                                            const itemTotalPrice = (Number(addon.price) || 0) * (isSelected ? quantity : 1);

                                                            return (
                                                                <div
                                                                    key={addonId}
                                                                    className={`purchaseplan-addon-card ${isLimitAddon ? 'is-limit' : 'is-module'}${isSelected ? ' is-selected' : ''}`}
                                                                    onClick={() => toggleAddonSelection(addonId)}
                                                                    role="checkbox"
                                                                    aria-checked={isSelected}
                                                                    tabIndex={0}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === ' ' || e.key === 'Enter') {
                                                                            e.preventDefault();
                                                                            toggleAddonSelection(addonId);
                                                                        }
                                                                    }}
                                                                >
                                                                    <div className="purchaseplan-addon-card-hero">
                                                                        <div className="purchaseplan-addon-card-top">
                                                                            <span
                                                                                className={`purchaseplan-addon-badge ${isLimitAddon ? 'is-limit' : 'is-module'}`}
                                                                            >
                                                                                {isLimitAddon ? (
                                                                                    <>
                                                                                        <ExtensionOutlinedIcon
                                                                                            className="purchaseplan-addon-badge-icon"
                                                                                            aria-hidden
                                                                                        />
                                                                                        {translations.limitaddon}
                                                                                    </>
                                                                                ) : (
                                                                                    <>
                                                                                        <AddCircleOutlineIcon
                                                                                            className="purchaseplan-addon-badge-icon"
                                                                                            aria-hidden
                                                                                        />
                                                                                        {translations.moduleaddon}
                                                                                    </>
                                                                                )}
                                                                            </span>

                                                                            <div className={`purchaseplan-addon-check-box${isSelected ? ' checked' : ''}`}>
                                                                                {isSelected && <CheckCircle className="addon-check-icon" aria-hidden />}
                                                                            </div>
                                                                        </div>

                                                                        <h5 className="purchaseplan-addon-name">
                                                                            {addon.addonname || '-'}
                                                                        </h5>

                                                                        <div className="purchaseplan-addon-price-row">
                                                                            <span className="purchaseplan-addon-price">
                                                                                {formatMoney(addon.price)}
                                                                            </span>
                                                                            <span className="purchaseplan-addon-period">
                                                                                <ScheduleOutlinedIcon
                                                                                    className="purchaseplan-addon-period-icon"
                                                                                    aria-hidden
                                                                                />
                                                                                {durationText}
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    <div className="purchaseplan-addon-card-body">
                                                                        {isLimitAddon ? (
                                                                            <div className="purchaseplan-addon-limit-box">
                                                                                <span className="purchaseplan-addon-limit-plus">+</span>
                                                                                <span className="purchaseplan-addon-limit-qty">
                                                                                    {effectiveLimit}
                                                                                </span>
                                                                                <span className="purchaseplan-addon-limit-page">
                                                                                    {pageLabel}
                                                                                </span>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="purchaseplan-addon-modules-box">
                                                                                {activeModules.length > 0 ? (
                                                                                    <ul className="purchaseplan-addon-modules-list">
                                                                                        {activeModules.map((mod) => (
                                                                                            <li key={mod.key} className="purchaseplan-addon-module-item">
                                                                                                <CheckCircle className="addon-mod-icon" aria-hidden />
                                                                                                <span>{mod.name}</span>
                                                                                            </li>
                                                                                        ))}
                                                                                    </ul>
                                                                                ) : (
                                                                                    <span className="purchaseplan-addon-no-mods">
                                                                                        {translations.moduledetails}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        )}

                                                                        {isLimitAddon && (
                                                                            <div
                                                                                className="purchaseplan-addon-qty-section"
                                                                                onClick={(e) => e.stopPropagation()}
                                                                            >
                                                                                <div className="purchaseplan-addon-qty-row">
                                                                                    <span className="purchaseplan-addon-qty-label">
                                                                                        {translations.quantity}:
                                                                                    </span>
                                                                                    <div className="purchaseplan-addon-stepper">
                                                                                        <button
                                                                                            type="button"
                                                                                            className="purchaseplan-addon-stepper-btn"
                                                                                            onClick={(e) => {
                                                                                                e.stopPropagation();
                                                                                                updateAddonQuantity(addonId, (quantity || 1) - 1);
                                                                                            }}
                                                                                            disabled={!isSelected}
                                                                                            aria-label={translations.decrease || translations.posdecreasequantity}
                                                                                        >
                                                                                            −
                                                                                        </button>
                                                                                        <input
                                                                                            type="number"
                                                                                            min={1}
                                                                                            max={999}
                                                                                            className="purchaseplan-addon-stepper-input"
                                                                                            value={isSelected ? quantity : 1}
                                                                                            onChange={(e) => {
                                                                                                e.stopPropagation();
                                                                                                updateAddonQuantity(addonId, e.target.value);
                                                                                            }}
                                                                                            onFocus={() => {
                                                                                                if (!isSelected) {
                                                                                                    toggleAddonSelection(addonId);
                                                                                                }
                                                                                            }}
                                                                                            aria-label={translations.quantity}
                                                                                        />
                                                                                        <button
                                                                                            type="button"
                                                                                            className="purchaseplan-addon-stepper-btn"
                                                                                            onClick={(e) => {
                                                                                                e.stopPropagation();
                                                                                                updateAddonQuantity(addonId, (quantity || 0) + 1);
                                                                                            }}
                                                                                            aria-label={translations.increase || translations.posincreasequantity}
                                                                                        >
                                                                                            +
                                                                                        </button>
                                                                                    </div>
                                                                                </div>

                                                                                {isSelected && (
                                                                                    <div className="purchaseplan-addon-item-subtotal">
                                                                                        <span className="subtotal-label">{translations.total}:</span>
                                                                                        <span className="subtotal-amount">
                                                                                            {formatMoney(itemTotalPrice)}
                                                                                            {quantity > 1 && (
                                                                                                <span className="subtotal-multiplier">
                                                                                                    {' '}({formatMoney(addon.price)} × {quantity})
                                                                                                </span>
                                                                                            )}
                                                                                        </span>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </section>
                                            )}

                                            <section className="purchaseplan-pricing">
                                                <h4 className="purchaseplan-section-title">
                                                    {translations.paymentdetails}
                                                </h4>
                                                <div className="purchaseplan-pricing-card">
                                                    <div className="purchaseplan-pricing-row">
                                                        <span>{translations.Price}</span>
                                                        <span>{formatMoney(planPricing?.originalPrice)}</span>
                                                    </div>
                                                    {planPricing?.hasDiscount && (
                                                        <div className="purchaseplan-pricing-row">
                                                            <span>{translations.discount}</span>
                                                            <span className="purchaseplan-discount">
                                                                -{formatMoney(planPricing.discountAmount)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {couponDiscountAmount > 0 && (
                                                        <div className="purchaseplan-pricing-row">
                                                            <span>{translations.coupondiscount}</span>
                                                            <span className="purchaseplan-discount">
                                                                -{formatMoney(couponDiscountAmount)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {addonTotalAmount > 0 && (
                                                        <div className="purchaseplan-pricing-row">
                                                            <span>
                                                                {translations.AddOns} ({selectedAddonsList.length})
                                                            </span>
                                                            <span className="purchaseplan-addon-total-price">
                                                                +{formatMoney(addonTotalAmount)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {referralDiscountAmount > 0 && (
                                                        <div className="purchaseplan-pricing-row">
                                                            <span>{translations.referraldiscount}</span>
                                                            <span className="purchaseplan-discount">
                                                                -{formatMoney(referralDiscountAmount)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    <div className="purchaseplan-pricing-row">
                                                        <span>{translations.Amount}</span>
                                                        <span>
                                                            {formatMoney(subtotalAfterAllDiscounts || planPricing?.priceAfterDiscount)}
                                                        </span>
                                                    </div>
                                                    {plan.taxes?.length > 0 && Number(totalTaxAfterCoupon || planPricing?.totalTaxAmount || 0) > 0 && (
                                                        <>
                                                            <div className="purchaseplan-tax-block">
                                                                <span className="purchaseplan-tax-heading">
                                                                    {translations.tax}
                                                                </span>
                                                                <ul className="purchaseplan-tax-list">
                                                                    {plan.taxes.map((tax, index) => {
                                                                        const taxAmount =
                                                                            tax.taxtype === 'percentage'
                                                                                ? ((subtotalAfterAllDiscounts || planPricing.priceAfterDiscount) *
                                                                                    tax.price) /
                                                                                100
                                                                                : tax.price;
                                                                        return (
                                                                            <li
                                                                                key={tax._id || `${tax.taxname}-${index}`}
                                                                                className="purchaseplan-tax-row"
                                                                            >
                                                                                <span>
                                                                                    {tax.taxname}{' '}
                                                                                    <span className="purchaseplan-tax-rate">
                                                                                        (
                                                                                        {formatTaxPrice(
                                                                                            tax.price,
                                                                                            tax.taxtype,
                                                                                            currency,
                                                                                        )}
                                                                                        )
                                                                                    </span>
                                                                                </span>
                                                                                <span>{formatMoney(taxAmount)}</span>
                                                                            </li>
                                                                        );
                                                                    })}
                                                                </ul>
                                                            </div>
                                                            <div className="purchaseplan-pricing-row">
                                                                <span>{translations.totaltax}</span>
                                                                <span>
                                                                    {formatMoney(totalTaxAfterCoupon || planPricing?.totalTaxAmount)}
                                                                </span>
                                                            </div>
                                                        </>
                                                    )}
                                                    <div className="purchaseplan-pricing-row purchaseplan-pricing-row--total">
                                                        <span>{translations.totalamount}</span>
                                                        <span>{formatMoney(finalTotalAfterCoupon || planPricing?.finalTotal)} {currencyName}</span>
                                                    </div>
                                                </div>
                                            </section>

                                            <div className="purchase-actions">
                                                <button
                                                    type="button"
                                                    className="purchase-btn"
                                                    onClick={handlePurchase}
                                                    disabled={
                                                        isPurchasing ||
                                                        !plan ||
                                                        !selectedPaymentMethod ||
                                                        razorpayNotReady
                                                    }
                                                >
                                                    {isPurchasing
                                                        ? translations.processing
                                                        : selectedPaymentMethod?.id === 'stripe'
                                                            ? `${translations.paywith} Stripe`
                                                            : selectedPaymentMethod?.id === 'paypal'
                                                                ? `${translations.paywith} PayPal`
                                                                : selectedPaymentMethod?.id === 'razorpay'
                                                                    ? `${translations.paywith} Razorpay`
                                                                    : translations.purchase}
                                                </button>
                                                {selectedPaymentMethod?.id === 'paypal' && (
                                                    <div id="paypal-button-container" className="purchaseplan-paypal-buttons-wrap"></div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="no-plan-message">
                                        <p>{translations.plannotfound}</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {showCouponModal && (
                <>
                    <div
                        className="modal fade show coupon-modal-wrapper"
                        tabIndex="-1"
                    >
                        <div className="modal-dialog modal-dialog-centered coupon-modal-dialog">
                            <div className="modal-content">
                                <div className="modal-header d-flex justify-content-between align-items-center">
                                    <h5 className="modal-title">
                                        {translations.availablecoupons}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close"
                                        onClick={() => setShowCouponModal(false)}
                                        aria-label={translations.close}
                                    />
                                </div>
                                <div className="modal-body coupon-modal-body">
                                    {visibleCoupons.length === 0 ? (
                                        <p className="text-center text-muted m-0 padding-3">
                                            {translations.nocouponsforplan}
                                        </p>
                                    ) : (
                                        <ul className="purchaseplan-modal-coupons-list">
                                            {visibleCoupons.map((coupon) => {
                                                const key = coupon._id || coupon.id || coupon.code || coupon.couponcode;
                                                const amount = Number(coupon.couponamount ?? coupon.discount ?? 0) || 0;
                                                const type = String(coupon.coupontype || coupon.discounttype || '').toLowerCase();
                                                const discountLabel = type === 'percentage'
                                                    ? `${amount}% ${translations.off}`
                                                    : `${formatMoney(amount)} ${translations.off}`;
                                                const codeStr = (coupon.couponcode || coupon.code || '').toUpperCase();
                                                const isApplied = Boolean(
                                                    appliedCoupon && (
                                                        (appliedCoupon._id && coupon._id && String(appliedCoupon._id) === String(coupon._id)) ||
                                                        (appliedCoupon.couponcode && coupon.couponcode && appliedCoupon.couponcode.toLowerCase() === coupon.couponcode.toLowerCase())
                                                    )
                                                );

                                                return (
                                                    <li key={key} className={`purchaseplan-modal-coupon-item${isApplied ? ' is-applied' : ''}`}>
                                                        <div className="coupon-item-top">
                                                            <div className="coupon-item-code-group">
                                                                <span className="coupon-code-badge">{codeStr}</span>
                                                                {coupon.couponname && <span className="coupon-name-title">{coupon.couponname}</span>}
                                                            </div>
                                                            <div className="coupon-item-action-group">
                                                                <span className="coupon-discount-chip">{discountLabel}</span>
                                                                <button
                                                                    type="button"
                                                                    className={`coupon-apply-btn${isApplied ? ' is-applied' : ''}`}
                                                                    onClick={() => {
                                                                        if (isApplied) {
                                                                            handleRemoveCouponCode();
                                                                        } else {
                                                                            setAppliedCoupon(coupon);
                                                                            setCouponInputCode(codeStr);
                                                                        }
                                                                        setShowCouponModal(false);
                                                                    }}
                                                                >
                                                                    {isApplied ? translations.remove : translations.apply}
                                                                </button>
                                                            </div>
                                                        </div>
                                                        {coupon.description && <p className="coupon-description-text">{coupon.description}</p>}
                                                        {coupon.validtill && (
                                                            <div className="coupon-validity-text">
                                                                <span>{translations.validtill}: {coupon.validtill}</span>
                                                            </div>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div
                        className="modal-backdrop fade show coupon-modal-backdrop"
                        onClick={() => setShowCouponModal(false)}
                    ></div>
                </>
            )}
        </>
    );
};

export default PurchasePlan;