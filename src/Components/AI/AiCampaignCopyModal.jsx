import { useMemo, useState } from 'react';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import CircularProgress from '@mui/material/CircularProgress';
import { useAuth } from '../../Middleware/Auth';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import { useLanguage } from '../../Context/useLanguage';
import Dropdown from '../Dropdown/Dropdown';
import '../../Scss/Pages/Custom/deletemodal.scss';
import '../../Scss/AI/aicopilot.scss';

const AiCampaignCopyModal = ({ isOpen, onClose, onUseCouponCode }) => {
    const { ownerId, token } = useAuth();
    const { selectedBranch } = useBranchFiscal();
    const { language, translations } = useLanguage();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [goal, setGoal] = useState('weekend_boost');
    const [offerSummary, setOfferSummary] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);
    const [copiedKey, setCopiedKey] = useState('');

    const campaignGoals = useMemo(
        () => [
            { value: 'weekend_boost', label: translations.aigoalweekendboost },
            { value: 'reactivate_dormant', label: translations.aigoalwindormant },
            { value: 'vip_reward', label: translations.aigoalvipreward },
            { value: 'new_menu_launch', label: translations.aigoalnewmenu },
        ],
        [translations]
    );

    if (!isOpen) return null;

    const handleGenerate = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await fetch(`${backendUrl}/Owner/AI/GenerateCampaignCopy/${ownerId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({
                    goal,
                    offerSummary,
                    branchId: selectedBranch,
                    language: language || 'English',
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data?.message || translations.servererror);
                return;
            }
            setResult(data);
        } catch {
            setError(translations.servererror);
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = (key, text) => {
        navigator.clipboard?.writeText(String(text || ''));
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(''), 1600);
    };

    return (
        <>
            <div
                className={`modal fade show ai-campaign-modal ${result ? 'has-result' : ''}`}
                tabIndex="-1"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ai-campaign-modal-title"
                onClick={() => !loading && onClose?.()}
            >
                <div
                    className={`modal-dialog modal-dialog-centered ${result ? 'modal-lg' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="modal-content">
                        <div className="modal-header">
                            <div className="ai-campaign-header-left">
                                <span className="ai-campaign-header-icon">
                                    <AutoAwesomeIcon fontSize="small" />
                                </span>
                                <h5 id="ai-campaign-modal-title" className="modal-title">
                                    {translations.aicampaigncopywriter}
                                </h5>
                            </div>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                disabled={loading}
                                aria-label={translations.close}
                            />
                        </div>

                        <form onSubmit={handleGenerate}>
                            <div className="modal-body">
                                {error && (
                                    <div className="alert alert-danger py-2 mb-0" role="alert">
                                        {error}
                                    </div>
                                )}

                                <div className="form-group">
                                    <label>{translations.campaigngoal}</label>
                                    <Dropdown
                                        options={campaignGoals}
                                        selectedValue={goal}
                                        onValueChange={(val) => setGoal(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        showSearch={false}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="aiOfferSummaryInput">{translations.offerdetailsdiscount}</label>
                                    <input
                                        id="aiOfferSummaryInput"
                                        type="text"
                                        className="form-control"
                                        value={offerSummary}
                                        onChange={(e) => setOfferSummary(e.target.value)}
                                        placeholder={translations.offerdetailsplaceholder}
                                    />
                                </div>

                                {result && (
                                    <div className="ai-copy-result-box">
                                        <div className="ai-copy-block">
                                            <div className="block-top">
                                                <span>
                                                    {translations.suggestedcouponcode}: <code className="ai-coupon-code-pill">{result.suggestedCouponCode}</code>
                                                </span>
                                                <div className="ai-copy-actions">
                                                    <button
                                                        type="button"
                                                        className="ai-copy-icon-btn"
                                                        onClick={() => handleCopy('code', result.suggestedCouponCode)}
                                                        title={copiedKey === 'code' ? translations.copied : translations.copy}
                                                        aria-label={translations.copy}
                                                    >
                                                        {copiedKey === 'code' ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                                    </button>
                                                    {onUseCouponCode && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-success submit-btn ai-create-coupon-btn"
                                                            onClick={() => onUseCouponCode(result.suggestedCouponCode, result.campaignTitle)}
                                                        >
                                                            {translations.createcoupon}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="ai-copy-block">
                                            <div className="block-top">
                                                <span>{translations.whatsappmessage}</span>
                                                <button
                                                    type="button"
                                                    className="ai-copy-icon-btn"
                                                    onClick={() => handleCopy('wa', result.whatsappMessage)}
                                                    title={copiedKey === 'wa' ? translations.copied : translations.copy}
                                                    aria-label={translations.copy}
                                                >
                                                    {copiedKey === 'wa' ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                                </button>
                                            </div>
                                            <pre>{result.whatsappMessage}</pre>
                                        </div>

                                        <div className="ai-copy-block">
                                            <div className="block-top">
                                                <span>{translations.pushnotification}</span>
                                                <button
                                                    type="button"
                                                    className="ai-copy-icon-btn"
                                                    onClick={() => handleCopy('push', `${result.pushTitle}\n${result.pushBody}`)}
                                                    title={copiedKey === 'push' ? translations.copied : translations.copy}
                                                    aria-label={translations.copy}
                                                >
                                                    {copiedKey === 'push' ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                                </button>
                                            </div>
                                            <pre><strong>{result.pushTitle}</strong>{'\n'}{result.pushBody}</pre>
                                        </div>

                                        <div className="ai-copy-block">
                                            <div className="block-top">
                                                <span>{translations.emailcopy}</span>
                                                <button
                                                    type="button"
                                                    className="ai-copy-icon-btn"
                                                    onClick={() => handleCopy('email', `${result.emailSubject}\n\n${result.emailBody}`)}
                                                    title={copiedKey === 'email' ? translations.copied : translations.copy}
                                                    aria-label={translations.copy}
                                                >
                                                    {copiedKey === 'email' ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                                </button>
                                            </div>
                                            <pre><strong>{translations.subjectprefix}</strong> {result.emailSubject}{'\n\n'}{result.emailBody}</pre>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-secondary cancelbtn"
                                    onClick={onClose}
                                    disabled={loading}
                                >
                                    {translations.cancel}
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-success submit-btn"
                                    disabled={loading || !offerSummary.trim()}
                                >
                                    {loading ? <CircularProgress size={16} color="inherit" /> : translations.generatecopy}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
            <div
                className="modal-backdrop fade show modal-backdrop-top"
                onClick={() => !loading && onClose?.()}
            />
        </>
    );
};

export default AiCampaignCopyModal;
