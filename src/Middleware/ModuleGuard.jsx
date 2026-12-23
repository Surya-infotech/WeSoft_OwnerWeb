import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../Context/useLanguage";
import useSubscriptionModules from "../Hooks/useSubscriptionModules";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import "../Scss/HRMS/hrms-locked.scss";

const getModuleLockCopy = (moduleKey, translations = {}) => {
    const normalized = String(moduleKey || "").toLowerCase();
    const map = {
        tablereservation: {
            title: translations.tablereservation,
            description: translations.tablereservationlockeddesc,
        },
        inventory: {
            title: translations.inventory,
            description: translations.inventorymodulelockeddesc,
        },
        finance: {
            title: translations.finance,
            description: translations.financemodulelockeddesc,
        },
        hrms: {
            title: translations.hrms,
            description: translations.hrmsmodulelockeddesc,
        },
        assetmanagement: {
            title: translations.assetmanagement,
            description: translations.assetmodulelockeddesc,
        },
        coupon: {
            title: translations.coupons,
            description: translations.couponmodulelockeddesc,
        },
        membership: {
            title: translations.membership,
            description: translations.membershipmodulelockeddesc,
        },
        rewards: {
            title: translations.loyaltyrewards,
            description: translations.loyaltymodulelockeddesc,
        },
        giftcards: {
            title: translations.giftcards,
            description: translations.gcmodulelockeddesc,
        },
        cashback: {
            title: translations.cashback,
            description: translations.cbmodulelockeddesc,
        },
        aiassistant: {
            title: translations.aiassistant,
            description: translations.aimodulelockeddesc,
        },
    };
    return (
        map[normalized] || {
            title: translations.premiumfeature,
            description: translations.modulelockeddesc,
        }
    );
};

/**
 * Route-level subscription guard wrapping feature pages in `OwnerWeb`.
 * Blocks premature child rendering/API calls while loading and displays an upgrade gate when disabled.
 */
const ModuleGuard = ({ module, title, description, children }) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { loading, isModuleEnabled } = useSubscriptionModules();

    if (loading) {
        return <LoadingSpinner type="page" />;
    }

    if (!isModuleEnabled(module)) {
        const copy = getModuleLockCopy(module, translations);
        const headingTitle = title || copy.title;
        return (
            <div className="module-guard-locked-wrap">
                <div className="hrms-locked-card">
                    <div className="locked-icon-circle">
                        <WorkspacePremiumIcon />
                    </div>
                    <h4>
                        {translations.premiumfeature}
                        {headingTitle ? ` — ${headingTitle}` : ""}
                    </h4>
                    <p>{description || copy.description}</p>
                    <button
                        type="button"
                        className="upgrade-plan-btn"
                        onClick={() => navigate("/System/PlanList")}
                    >
                        {translations.upgradeplan}
                    </button>
                </div>
            </div>
        );
    }

    return children;
};

export default ModuleGuard;
