import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloseIcon from '@mui/icons-material/Close';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import ExtensionOutlinedIcon from '@mui/icons-material/ExtensionOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import LoadingSpinner from '../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../Pages/Custom/WarningModal';
import '../../Scss/Components/Subscription/planlist.scss';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { formatCurrencyWithConfig, formatDuration, getFeatureList, getFeatureValue, getModuleDefs } from '../../utils/PlanUtils';

const getPlanPricing = (plan) => {
    const originalPrice = plan.price || 0;
    const discountAmount =
        plan.isdiscount && plan.discount
            ? plan.discounttype === 'percentage'
                ? (originalPrice * plan.discount) / 100
                : plan.discount
            : 0;
    return {
        originalPrice,
        discountAmount,
        finalPrice: originalPrice - discountAmount,
        hasDiscount: discountAmount > 0,
    };
};

const PlanList = () => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [plans, setPlans] = useState([]);
    const [addons, setAddons] = useState([]);
    const [currency, setCurrency] = useState(null);
    const [yearlyDiscount, setYearlyDiscount] = useState('');
    const [yearlyDiscountType, setYearlyDiscountType] = useState('percentage');
    const [activeTab, setActiveTab] = useState('month');
    const [showSelectPlanWarning, setShowSelectPlanWarning] = useState(false);
    const [selectedPlanId, setSelectedPlanId] = useState(null);
    const token = localStorage.getItem(tokenname);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Plan) document.title = translations.Plan + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchPlansAndAddons = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setLoading(true);
                const [plansResponse, addonsResponse] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Subscription/GetPlans_landingpage`, {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                    }),
                    fetch(`${adminPanelBackendPath}/Subscription/GetAddons`, {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                    }).catch(() => null),
                ]);

                const data = await plansResponse.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (plansResponse.ok) {
                    const allPlans = data.plans || data || [];
                    setPlans(allPlans.filter((plan) => plan.plantype === 'paid'));
                    setCurrency(data.currency || null);
                    setYearlyDiscount(data.yearlydiscount || '');
                    setYearlyDiscountType(data.yearlydiscounttype || 'percentage');
                } else {
                    const errorMessages = {
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                }

                if (addonsResponse && addonsResponse.ok) {
                    const addonData = await addonsResponse.json();
                    if (!HandleUnauthorized(addonData, logoutUser, navigate)) {
                        const allAddons = addonData.addons || (Array.isArray(addonData) ? addonData : []);
                        setAddons(allAddons);
                        if (!data.currency && addonData.currency) {
                            setCurrency(addonData.currency);
                        }
                    }
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchPlansAndAddons();
    }, [navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations]);

    const filteredPlans = useMemo(
        () =>
            plans
                .filter((plan) =>
                    activeTab === 'month' ? plan.duration === 'month' : plan.duration === 'year',
                )
                .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0)),
        [plans, activeTab],
    );

    const filteredAddons = useMemo(
        () =>
            addons
                .filter((addon) => {
                    const isStatusActive =
                        addon.status === undefined || addon.status === null || addon.status === true;
                    if (!isStatusActive) return false;
                    const addonDuration = (addon.duration || '').toLowerCase();
                    return activeTab === 'month'
                        ? addonDuration === 'month' || addonDuration === 'months'
                        : addonDuration === 'year' || addonDuration === 'years';
                })
                .sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0)),
        [addons, activeTab],
    );

    const moduleDefs = useMemo(() => getModuleDefs(translations), [translations]);

    const orderTypeFeatures = useMemo(
        () => [
            { key: 'dinein', name: translations.dinein },
            { key: 'delivery', name: translations.delivery },
            { key: 'pickup', name: translations.pickup },
            { key: 'quick', name: translations.quickorder },
            { key: 'takeaway', name: translations.takeaway },
        ],
        [translations],
    );

    const employeeRoleFeatures = useMemo(
        () => [
            { key: 'waiter', name: translations.waiter },
            { key: 'cashier', name: translations.cashier },
            { key: 'chef', name: translations.chef },
            { key: 'headchef', name: translations.headchef },
            { key: 'deliverydriver', name: translations.delivery },
            { key: 'host', name: translations.host },
        ],
        [translations],
    );

    const coreFeatures = useMemo(
        () => [
            { key: 'qrmenu', name: translations.qrmenu },
            { key: 'onlinepayment', name: translations.onlinepaymentsupport },
            { key: 'support', name: translations.supportmanagement },
            { key: 'dealsbundles', name: translations.dealsbundles },
            { key: 'tipmanagement', name: translations.tipmanagement },
        ],
        [translations],
    );

    const customLimitPages = useMemo(() => {
        const pagesSet = new Set();
        const knownKeys = ['business', 'branch', 'employee', 'item', 'pos', 'kot'];
        filteredPlans.forEach((plan) => {
            if (Array.isArray(plan.planlimits)) {
                plan.planlimits.forEach((limit) => {
                    if (limit && limit.page) {
                        const pageLower = limit.page.toLowerCase();
                        if (!knownKeys.some((k) => pageLower.includes(k))) {
                            pagesSet.add(limit.page);
                        }
                    }
                });
            }
        });
        return Array.from(pagesSet);
    }, [filteredPlans]);

    const getLimitDisplay = (plan, pageName) => {
        if (plan.planaccess === 'unlimited') {
            return translations.unlimited;
        }
        if (!plan.planlimits || !Array.isArray(plan.planlimits)) return '-';
        const featureNameLower = pageName.toLowerCase();
        const pageLimit = plan.planlimits.find((l) => {
            if (!l || !l.page) return false;
            const pName = l.page.toLowerCase();
            return (
                pName === featureNameLower ||
                pName.includes(featureNameLower) ||
                featureNameLower.includes(pName)
            );
        });
        if (!pageLimit || !pageLimit.limit) return '-';
        const limitValue = pageLimit.limit.trim();
        if (limitValue.toLowerCase() === 'unlimited' || limitValue === '') {
            return translations.unlimited;
        }
        return limitValue;
    };

    const handleSelectPlan = (planId) => {
        setSelectedPlanId(planId);
        setShowSelectPlanWarning(true);
    };

    const handleWarningClose = () => {
        setShowSelectPlanWarning(false);
        if (selectedPlanId) {
            navigate(`/System/PurchasePlan/${selectedPlanId}`);
            setSelectedPlanId(null);
        }
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {showSelectPlanWarning && (
                <WarningModal message={translations.planwarningbeforepurchase} onClose={handleWarningClose} />
            )}
            <div className="Plan-container">
                <div className="plan-container">
                    <div className="plan-page-head">
                        <h6 className="plan-headingname">{translations.Plan}</h6>
                        <button
                            type="button"
                            className="plan-back"
                            onClick={() => navigate('/System/Subscription')}
                        >
                            <ArrowBackIcon className="plan-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>

                    <div className="plan-list-container">
                        {loading ? (
                            <div className="plan-list-loading">
                                <LoadingSpinner type="detail" />
                            </div>
                        ) : plans.length === 0 ? (
                            <div className="no-plans-message">
                                <p>{translations.noplansfound}</p>
                            </div>
                        ) : (
                            <>
                                <div className="plan-period-toggle-wrap">
                                    <div
                                        className="plan-period-toggle"
                                        role="tablist"
                                        aria-label={translations.Plan}
                                    >
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={activeTab === 'month'}
                                            className={`plan-period-btn ${activeTab === 'month' ? 'is-active' : ''}`}
                                            onClick={() => setActiveTab('month')}
                                        >
                                            {translations.monthly}
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={activeTab === 'year'}
                                            className={`plan-period-btn ${activeTab === 'year' ? 'is-active' : ''}`}
                                            onClick={() => setActiveTab('year')}
                                        >
                                            {translations.yearly}
                                            {yearlyDiscount && Number(yearlyDiscount) > 0 && (
                                                <span className="yearly-discount-badge">
                                                    {(yearlyDiscountType || '').toLowerCase() === 'month'
                                                        ? `${yearlyDiscount} ${Number(yearlyDiscount) === 1 ? (translations.monthfree) : (translations.monthsfree)}`
                                                        : `${yearlyDiscount}% ${translations.off}`}
                                                </span>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                {filteredPlans.length === 0 ? (
                                    <div className="no-plans-message">
                                        <p>{translations.noplansavailablforperiod}</p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="plan-cards-grid">
                                            {filteredPlans.map((plan) => {
                                                const planId = plan._id || plan.id;
                                                const { originalPrice, finalPrice, hasDiscount } =
                                                    getPlanPricing(plan);
                                                const features = getFeatureList(plan, translations);
                                                const isPopular = Boolean(plan.ismostpopular);
                                                const durationText =
                                                    plan.duration && plan.durationvalue
                                                        ? formatDuration(
                                                            plan.durationvalue,
                                                            plan.duration,
                                                            translations,
                                                        )
                                                        : null;

                                                return (
                                                    <article
                                                        key={planId}
                                                        className={`plan-card${isPopular ? ' is-popular' : ''}${hasDiscount ? ' has-discount' : ''}`}
                                                    >
                                                        <div className="plan-card-inner">
                                                            <header className="plan-card-hero">
                                                                <div className="plan-title-duration-row">
                                                                    <h3 className="plan-card-title">
                                                                        {plan.planname || '-'}
                                                                    </h3>
                                                                    {isPopular && (
                                                                        <span className="plan-popular-badge">
                                                                            <StarRoundedIcon
                                                                                className="plan-title-star-icon"
                                                                                aria-hidden
                                                                            />
                                                                            {translations.popular}
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="plan-price-row">
                                                                    <div className="plan-price">
                                                                        {plan.price ? (
                                                                            <>
                                                                                <span className="plan-amount">
                                                                                    {formatCurrencyWithConfig(
                                                                                        hasDiscount
                                                                                            ? finalPrice
                                                                                            : originalPrice,
                                                                                        currency,
                                                                                    )}
                                                                                </span>
                                                                                {durationText && (
                                                                                    <span className="plan-card-duration">
                                                                                        <ScheduleOutlinedIcon
                                                                                            className="plan-card-inline-icon"
                                                                                            aria-hidden
                                                                                        />
                                                                                        {durationText}
                                                                                    </span>
                                                                                )}
                                                                                {hasDiscount && (
                                                                                    <span className="original-price">
                                                                                        {formatCurrencyWithConfig(
                                                                                            originalPrice,
                                                                                            currency,
                                                                                        )}
                                                                                    </span>
                                                                                )}
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <span className="plan-amount plan-amount--free">
                                                                                    {translations.free}
                                                                                </span>
                                                                                {durationText && (
                                                                                    <span className="plan-card-duration">
                                                                                        <ScheduleOutlinedIcon
                                                                                            className="plan-card-inline-icon"
                                                                                            aria-hidden
                                                                                        />
                                                                                        {durationText}
                                                                                    </span>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                        {hasDiscount && (
                                                                            <span className="plan-discount-chip">
                                                                                {plan.discounttype === 'percentage'
                                                                                    ? `${plan.discount}% ${translations.off}`
                                                                                    : `${formatCurrencyWithConfig(plan.discount, currency)} ${translations.off}`}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </header>

                                                            {features.length > 0 && (
                                                                <div className="plan-capacity-grid">
                                                                    {features.map((feature, index) => (
                                                                        <div
                                                                            key={`${feature.name}-${index}`}
                                                                            className="plan-capacity-pill"
                                                                        >
                                                                            <span className="plan-capacity-value">
                                                                                {feature.value}
                                                                            </span>
                                                                            <span className="plan-capacity-label">
                                                                                {feature.name}
                                                                            </span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}

                                                            {moduleDefs.length > 0 && (
                                                                <section className="plan-limits">
                                                                    <div className="plan-limits-header">
                                                                        <span>{translations.includedmodules}</span>
                                                                    </div>
                                                                    <ul className="plan-limits-list">
                                                                        {moduleDefs.map((module) => {
                                                                            const isIncluded = Boolean(
                                                                                plan.modules && plan.modules[module.key],
                                                                            );
                                                                            return (
                                                                                <li
                                                                                    key={module.key}
                                                                                    className={`plan-limit-row ${isIncluded ? 'is-included' : 'is-excluded'}`}
                                                                                >
                                                                                    <span className="plan-limit-label">
                                                                                        {isIncluded ? (
                                                                                            <CheckCircleIcon
                                                                                                className="plan-limit-icon"
                                                                                                aria-hidden
                                                                                            />
                                                                                        ) : (
                                                                                            <CloseIcon
                                                                                                className="plan-limit-icon plan-limit-icon--excluded"
                                                                                                aria-hidden
                                                                                            />
                                                                                        )}
                                                                                        {module.name}
                                                                                    </span>
                                                                                </li>
                                                                            );
                                                                        })}
                                                                    </ul>
                                                                </section>
                                                            )}
                                                        </div>

                                                        <div className="plan-card-footer">
                                                            <button
                                                                type="button"
                                                                className="select-plan-btn"
                                                                onClick={() => handleSelectPlan(planId)}
                                                            >
                                                                {translations.selectplan}
                                                            </button>
                                                        </div>
                                                    </article>
                                                );
                                            })}
                                        </div>

                                        <div className="plan-addons-wrapper">
                                            <div className="plan-addons-header">
                                                <h3 className="plan-addons-title">
                                                    {translations.availableaddons}
                                                </h3>
                                                <p className="plan-addons-subtitle">
                                                    {translations.addondescription}
                                                </p>
                                            </div>

                                            {filteredAddons.length === 0 ? (
                                                <div className="no-addons-message">
                                                    <p>
                                                        {translations.noaddonsforperiod}
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="addon-cards-grid">
                                                    {filteredAddons.map((addon) => {
                                                        const addonId = addon._id || addon.id || addon.addonid;
                                                        const isLimitAddon = addon.addontype === 'limit';
                                                        const durationText =
                                                            addon.duration && addon.durationvalue
                                                                ? formatDuration(
                                                                    addon.durationvalue,
                                                                    addon.duration,
                                                                    translations,
                                                                )
                                                                : activeTab === 'month'
                                                                    ? translations.Month
                                                                    : translations.Year;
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

                                                        return (
                                                            <article
                                                                key={addonId}
                                                                className={`addon-card ${isLimitAddon ? 'is-limit' : 'is-module'}`}
                                                            >
                                                                <div className="addon-card-inner">
                                                                    <header className="addon-card-hero">
                                                                        <div className="addon-card-top-row">
                                                                            <span
                                                                                className={`addon-type-badge ${isLimitAddon ? 'is-limit' : 'is-module'}`}
                                                                            >
                                                                                {isLimitAddon ? (
                                                                                    <>
                                                                                        <ExtensionOutlinedIcon
                                                                                            className="addon-badge-icon"
                                                                                            aria-hidden
                                                                                        />
                                                                                        {translations.limitaddon}
                                                                                    </>
                                                                                ) : (
                                                                                    <>
                                                                                        <AddCircleOutlineIcon
                                                                                            className="addon-badge-icon"
                                                                                            aria-hidden
                                                                                        />
                                                                                        {translations.moduleaddon}
                                                                                    </>
                                                                                )}
                                                                            </span>

                                                                            <span className="addon-duration-chip">
                                                                                <ScheduleOutlinedIcon
                                                                                    className="addon-duration-icon"
                                                                                    aria-hidden
                                                                                />
                                                                                {durationText}
                                                                            </span>
                                                                        </div>

                                                                        <h4 className="addon-card-title">
                                                                            {addon.addonname || '-'}
                                                                        </h4>

                                                                        <div className="addon-price-row">
                                                                            <span className="addon-amount">
                                                                                {formatCurrencyWithConfig(
                                                                                    addon.price,
                                                                                    currency,
                                                                                )}
                                                                            </span>
                                                                        </div>
                                                                    </header>

                                                                    <section className="addon-card-body">
                                                                        {isLimitAddon ? (
                                                                            <div className="addon-limit-highlight">
                                                                                <div className="addon-limit-value-box">
                                                                                    <span className="addon-limit-plus">+</span>
                                                                                    <span className="addon-limit-qty">
                                                                                        {addon.pagelimit}
                                                                                    </span>
                                                                                    <span className="addon-limit-target">
                                                                                        {pageLabel}
                                                                                    </span>
                                                                                </div>
                                                                                <p className="addon-limit-desc">
                                                                                    {translations.extralimit}{' '}
                                                                                    {translations.for}{' '}
                                                                                    <strong>{pageLabel}</strong>
                                                                                </p>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="addon-modules-section">
                                                                                <div className="addon-modules-title">
                                                                                    {translations.includedmodules}
                                                                                </div>
                                                                                {activeModules.length > 0 ? (
                                                                                    <ul className="addon-modules-list">
                                                                                        {activeModules.map((mod) => (
                                                                                            <li
                                                                                                key={mod.key}
                                                                                                className="addon-module-item"
                                                                                            >
                                                                                                <CheckCircleIcon
                                                                                                    className="addon-module-icon"
                                                                                                    aria-hidden
                                                                                                />
                                                                                                <span>{mod.name}</span>
                                                                                            </li>
                                                                                        ))}
                                                                                    </ul>
                                                                                ) : (
                                                                                    <p className="addon-empty-modules">
                                                                                        {translations.moduledetails}
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </section>
                                                                </div>
                                                            </article>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {filteredPlans.length > 0 && (
                                            <div className="plan-comparison-wrapper">
                                                <div className="plan-comparison-header">
                                                    <h3 className="plan-comparison-title">
                                                        {translations.plancomparison}
                                                    </h3>
                                                    <p className="plan-comparison-subtitle">
                                                        {translations.plancomparisonsubtitle}
                                                    </p>
                                                </div>

                                                <div className="plan-comparison-table-container">
                                                    <table className="plan-comparison-table">
                                                        <thead>
                                                            <tr>
                                                                <th className="comparison-feature-col">
                                                                    <div className="comparison-feature-col-inner">
                                                                        <span className="comparison-header-label">
                                                                            {translations.features}
                                                                        </span>
                                                                    </div>
                                                                </th>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const { originalPrice, finalPrice, hasDiscount } =
                                                                        getPlanPricing(plan);
                                                                    const isPopular = Boolean(plan.ismostpopular);
                                                                    const planDurationText =
                                                                        plan.duration && plan.durationvalue
                                                                            ? formatDuration(
                                                                                plan.durationvalue,
                                                                                plan.duration,
                                                                                translations,
                                                                            )
                                                                            : activeTab === 'month'
                                                                                ? translations.Month
                                                                                : translations.Year;

                                                                    return (
                                                                        <th
                                                                            key={`col-${planId}`}
                                                                            className={`comparison-plan-col${isPopular ? ' is-popular' : ''}`}
                                                                        >
                                                                            <div className="comparison-plan-header-content">
                                                                                <div className="comparison-plan-badge-slot">
                                                                                    {isPopular && (
                                                                                        <span className="comparison-popular-badge">
                                                                                            <StarRoundedIcon
                                                                                                className="comparison-star-icon"
                                                                                                aria-hidden
                                                                                            />
                                                                                            {translations.popular}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                                <h4 className="comparison-plan-title">
                                                                                    {plan.planname || '-'}
                                                                                </h4>
                                                                                <div className="comparison-plan-price">
                                                                                    {plan.price ? (
                                                                                        <>
                                                                                            <span className="comparison-plan-amount">
                                                                                                {formatCurrencyWithConfig(
                                                                                                    hasDiscount
                                                                                                        ? finalPrice
                                                                                                        : originalPrice,
                                                                                                    currency,
                                                                                                )}
                                                                                            </span>
                                                                                            {hasDiscount && (
                                                                                                <span className="comparison-original-price">
                                                                                                    {formatCurrencyWithConfig(
                                                                                                        originalPrice,
                                                                                                        currency,
                                                                                                    )}
                                                                                                </span>
                                                                                            )}
                                                                                            <span className="comparison-plan-period">
                                                                                                <ScheduleOutlinedIcon
                                                                                                    className="comparison-period-icon"
                                                                                                    aria-hidden
                                                                                                />
                                                                                                {planDurationText}
                                                                                            </span>
                                                                                        </>
                                                                                    ) : (
                                                                                        <span className="comparison-plan-amount comparison-plan-amount--free">
                                                                                            {translations.free}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                                <button
                                                                                    type="button"
                                                                                    className="select-plan-btn comparison-select-btn"
                                                                                    onClick={() => handleSelectPlan(planId)}
                                                                                >
                                                                                    {translations.selectplan}
                                                                                </button>
                                                                            </div>
                                                                        </th>
                                                                    );
                                                                })}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {/* Plan Limits Category */}
                                                            <tr className="comparison-category-row">
                                                                <td colSpan={filteredPlans.length + 1}>
                                                                    {translations.planlimits}
                                                                </td>
                                                            </tr>

                                                            {/* Business Row */}
                                                            <tr className="comparison-data-row">
                                                                <td className="comparison-feature-name">
                                                                    {translations.Business}
                                                                </td>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const val = getFeatureValue(plan, 'business', translations);
                                                                    return (
                                                                        <td key={`bus-${planId}`} className="comparison-val-cell">
                                                                            <span className="comparison-val-text">{val}</span>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>

                                                            {/* Branch Row */}
                                                            <tr className="comparison-data-row">
                                                                <td className="comparison-feature-name">
                                                                    {translations.branch}
                                                                </td>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const val = getFeatureValue(plan, 'branch', translations);
                                                                    return (
                                                                        <td key={`br-${planId}`} className="comparison-val-cell">
                                                                            <span className="comparison-val-text">{val}</span>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>

                                                            {/* Employee Row */}
                                                            <tr className="comparison-data-row">
                                                                <td className="comparison-feature-name">
                                                                    {translations.Employee}
                                                                </td>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const val = getFeatureValue(plan, 'employee', translations, true);
                                                                    return (
                                                                        <td key={`emp-${planId}`} className="comparison-val-cell">
                                                                            <span className="comparison-val-text">{val}</span>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>

                                                            {/* Item Row */}
                                                            <tr className="comparison-data-row">
                                                                <td className="comparison-feature-name">
                                                                    {translations.Item}
                                                                </td>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const val = getFeatureValue(plan, 'item', translations, true);
                                                                    return (
                                                                        <td key={`item-${planId}`} className="comparison-val-cell">
                                                                            <span className="comparison-val-text">{val}</span>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>

                                                            {/* POS Terminal Row */}
                                                            <tr className="comparison-data-row">
                                                                <td className="comparison-feature-name">
                                                                    {translations.posterminal}
                                                                </td>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const val = getFeatureValue(plan, 'pos', translations, true);
                                                                    return (
                                                                        <td key={`pos-${planId}`} className="comparison-val-cell">
                                                                            <span className="comparison-val-text">{val}</span>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>

                                                            {/* KOT Terminal Row */}
                                                            <tr className="comparison-data-row">
                                                                <td className="comparison-feature-name">
                                                                    {translations.kotterminal}
                                                                </td>
                                                                {filteredPlans.map((plan) => {
                                                                    const planId = plan._id || plan.id;
                                                                    const val = getFeatureValue(plan, 'kot', translations, true);
                                                                    return (
                                                                        <td key={`kot-${planId}`} className="comparison-val-cell">
                                                                            <span className="comparison-val-text">{val}</span>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>

                                                            {/* Custom Limit Rows */}
                                                            {customLimitPages.map((pageName) => (
                                                                <tr key={`custom-lim-${pageName}`} className="comparison-data-row">
                                                                    <td className="comparison-feature-name">
                                                                        {translations[pageName] ||
                                                                            translations[pageName.toLowerCase()] ||
                                                                            pageName}
                                                                    </td>
                                                                    {filteredPlans.map((plan) => {
                                                                        const planId = plan._id || plan.id;
                                                                        const val = getLimitDisplay(plan, pageName);
                                                                        return (
                                                                            <td
                                                                                key={`cust-${pageName}-${planId}`}
                                                                                className="comparison-val-cell"
                                                                            >
                                                                                <span className="comparison-val-text">{val}</span>
                                                                            </td>
                                                                        );
                                                                    })}
                                                                </tr>
                                                            ))}

                                                            {/* Order Types Category */}
                                                            <tr className="comparison-category-row">
                                                                <td colSpan={filteredPlans.length + 1}>
                                                                    {translations.ordertypes}
                                                                </td>
                                                            </tr>

                                                            {/* Order Type Rows */}
                                                            {orderTypeFeatures.map((ot) => (
                                                                <tr key={`ot-${ot.key}`} className="comparison-data-row">
                                                                    <td className="comparison-feature-name">
                                                                        {ot.name}
                                                                    </td>
                                                                    {filteredPlans.map((plan) => {
                                                                        const planId = plan._id || plan.id;
                                                                        return (
                                                                            <td
                                                                                key={`ot-${ot.key}-${planId}`}
                                                                                className="comparison-val-cell"
                                                                            >
                                                                                <span className="comparison-status-badge is-included">
                                                                                    <CheckCircleIcon
                                                                                        className="comparison-check-icon"
                                                                                        aria-hidden
                                                                                    />
                                                                                </span>
                                                                            </td>
                                                                        );
                                                                    })}
                                                                </tr>
                                                            ))}

                                                            {/* Employee Roles Category */}
                                                            <tr className="comparison-category-row">
                                                                <td colSpan={filteredPlans.length + 1}>
                                                                    {translations.employeeroles}
                                                                </td>
                                                            </tr>

                                                            {/* Employee Role Rows */}
                                                            {employeeRoleFeatures.map((role) => (
                                                                <tr key={`role-${role.key}`} className="comparison-data-row">
                                                                    <td className="comparison-feature-name">
                                                                        {role.name}
                                                                    </td>
                                                                    {filteredPlans.map((plan) => {
                                                                        const planId = plan._id || plan.id;
                                                                        return (
                                                                            <td
                                                                                key={`role-${role.key}-${planId}`}
                                                                                className="comparison-val-cell"
                                                                            >
                                                                                <span className="comparison-status-badge is-included">
                                                                                    <CheckCircleIcon
                                                                                        className="comparison-check-icon"
                                                                                        aria-hidden
                                                                                    />
                                                                                </span>
                                                                            </td>
                                                                        );
                                                                    })}
                                                                </tr>
                                                            ))}

                                                            {/* Core Features Category */}
                                                            <tr className="comparison-category-row">
                                                                <td colSpan={filteredPlans.length + 1}>
                                                                    {translations.corefeatures}
                                                                </td>
                                                            </tr>

                                                            {/* Core Feature Rows */}
                                                            {coreFeatures.map((feat) => (
                                                                <tr key={`core-${feat.key}`} className="comparison-data-row">
                                                                    <td className="comparison-feature-name">
                                                                        {feat.name}
                                                                    </td>
                                                                    {filteredPlans.map((plan) => {
                                                                        const planId = plan._id || plan.id;
                                                                        return (
                                                                            <td
                                                                                key={`core-${feat.key}-${planId}`}
                                                                                className="comparison-val-cell"
                                                                            >
                                                                                <span className="comparison-status-badge is-included">
                                                                                    <CheckCircleIcon
                                                                                        className="comparison-check-icon"
                                                                                        aria-hidden
                                                                                    />
                                                                                </span>
                                                                            </td>
                                                                        );
                                                                    })}
                                                                </tr>
                                                            ))}

                                                            {/* Module Details Category */}
                                                            {moduleDefs.length > 0 && (
                                                                <>
                                                                    <tr className="comparison-category-row">
                                                                        <td colSpan={filteredPlans.length + 1}>
                                                                            {translations.moduledetails}
                                                                        </td>
                                                                    </tr>

                                                                    {/* Module Rows */}
                                                                    {moduleDefs.map((mod) => (
                                                                        <tr key={`mod-${mod.key}`} className="comparison-data-row">
                                                                            <td className="comparison-feature-name">
                                                                                {mod.name}
                                                                            </td>
                                                                            {filteredPlans.map((plan) => {
                                                                                const planId = plan._id || plan.id;
                                                                                const isIncluded = Boolean(
                                                                                    plan.modules && plan.modules[mod.key],
                                                                                );
                                                                                return (
                                                                                    <td
                                                                                        key={`mod-${mod.key}-${planId}`}
                                                                                        className="comparison-val-cell"
                                                                                    >
                                                                                        {isIncluded ? (
                                                                                            <span className="comparison-status-badge is-included">
                                                                                                <CheckCircleIcon
                                                                                                    className="comparison-check-icon"
                                                                                                    aria-hidden
                                                                                                />
                                                                                            </span>
                                                                                        ) : (
                                                                                            <span className="comparison-status-badge is-excluded">
                                                                                                <CloseIcon
                                                                                                    className="comparison-cross-icon"
                                                                                                    aria-hidden
                                                                                                />
                                                                                            </span>
                                                                                        )}
                                                                                    </td>
                                                                                );
                                                                            })}
                                                                        </tr>
                                                                    ))}
                                                                </>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default PlanList;