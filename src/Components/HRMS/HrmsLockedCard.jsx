import WorkspacePremiumIcon from '@mui/icons-material/WorkspacePremium';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../Context/useLanguage';
import '../../Scss/HRMS/hrms-locked.scss';

/**
 * Shared subscription gate card shown across HRMS pages when the active plan/add-on
 * does not include the `hrms` module.
 */
const HrmsLockedCard = ({ description }) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();

    return (
        <div className="hrms-locked-card">
            <div className="locked-icon-circle">
                <WorkspacePremiumIcon />
            </div>
            <h4>{translations.premiumfeature}</h4>
            <p>{description || translations.hrmsmodulelockeddesc}</p>
            <button
                type="button"
                className="upgrade-plan-btn"
                onClick={() => navigate('/System/PlanList')}
            >
                {translations.upgradeplan}
            </button>
        </div>
    );
};

export default HrmsLockedCard;
