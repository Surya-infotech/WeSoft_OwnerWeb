import RefreshIcon from '@mui/icons-material/Refresh';
import StorefrontIcon from '@mui/icons-material/Storefront';
import LanguageDropdown from '../General/LanguageDropdown';
import { useLanguage } from '../../Context/useLanguage';
import '../../Scss/Public/branch-inactive.scss';

/**
 * Clean, modern inactive branch screen shown when public POS or KOT is accessed
 * for a branch whose status is false (inactive).
 */
const BranchInactiveView = ({ branchName = "", type = "POS", onRetry = null }) => {
  const { translations } = useLanguage();

  const title = branchName || translations.branch;
  const typeLabel = type === "KOT" ? translations.KOT : translations.POS;
  const heading = translations.branchinactiveheading;
  const message = translations.branchiscurrentlyinactive;

  return (
    <div className="branch-inactive-wrapper">
      <header className="branch-inactive-header">
        <div className="branch-inactive-brand">
          <span className="brand-logo-text">SavoryOps</span>
          <span className="brand-context-badge">{typeLabel}</span>
        </div>
        <div className="branch-inactive-header-actions">
          <LanguageDropdown />
        </div>
      </header>

      <main className="branch-inactive-content">
        <div className="branch-inactive-card">
          <div className="branch-inactive-icon-wrapper" aria-hidden="true">
            <StorefrontIcon />
          </div>

          <div className="branch-inactive-status-pill">
            <span className="status-dot" />
            <span>{translations.branchinactive}</span>
          </div>

          <h1 className="branch-inactive-title">{title}</h1>
          <h2 className="branch-inactive-subtitle">{heading}</h2>

          <p className="branch-inactive-description">
            {message}
          </p>

          <div className="branch-inactive-actions">
            {onRetry && (
              <button
                type="button"
                className="retry-btn"
                onClick={onRetry}
              >
                <RefreshIcon />
                <span>{translations.checkagain}</span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default BranchInactiveView;