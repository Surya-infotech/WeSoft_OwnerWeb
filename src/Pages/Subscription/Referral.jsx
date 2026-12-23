import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LoyaltyIcon from '@mui/icons-material/Loyalty';
import RedeemIcon from '@mui/icons-material/Redeem';
import ShareIcon from '@mui/icons-material/Share';
import StarsIcon from '@mui/icons-material/Stars';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import Tooltip from '@mui/material/Tooltip';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import '../../Scss/Pages/General/referral.scss';
import CheckToken from '../../utils/CheckToken';
import { copyTextToClipboard } from '../../utils/copyToClipboard';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import AlertMessage from '../Custom/AlertMessage';
import TableSkeleton from '../Custom/TableSkeleton';
import Pagination from '../Custom/Pagination';
import WarningModal from '../Custom/WarningModal';

const Referral = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [referralData, setReferralData] = useState({
        referralcode: '',
        pointsPerReferral: 0,
        totalreferralpoint: 0,
        redeemedpoint: 0,
        referralpoint: 0,
        referraldetails: [],
    });

    const getStatusLabel = useCallback(
        (status) => {
            const map = {
                Pending: translations.pending,
                Credit: translations.referralstatuscredit,
                Redeemed: translations.referralstatusredeemed,
            };
            return map[status] || status;
        },
        [translations],
    );

    const getStatusClass = (status) => {
        const key = (status || '').toLowerCase();
        if (key === 'pending') return 'status-pending';
        if (key === 'credit') return 'status-credit';
        if (key === 'redeemed') return 'status-redeemed';
        return 'status-default';
    };

    const statCards = useMemo(
        () => [
            {
                key: 'total-points',
                label: translations.totalreferralpoints,
                value: referralData.totalreferralpoint,
                Icon: StarsIcon,
            },
            {
                key: 'redeemed',
                label: translations.redeemedpoints,
                value: referralData.redeemedpoint,
                Icon: RedeemIcon,
            },
            {
                key: 'available',
                label: translations.availablereferralpoints,
                value: referralData.referralpoint,
                Icon: AccountBalanceWalletIcon,
                highlight: true,
            },
            {
                key: 'per-referral',
                label: translations.pointsperreferral,
                value: referralData.pointsPerReferral,
                Icon: LoyaltyIcon,
            },
        ],
        [translations, referralData],
    );

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Referral) document.title = translations.Referral + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state?.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state?.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    const fetchReferralDetails = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: currentPage,
                limit: pageSize,
            });
            const response = await fetch(
                `${adminPanelBackendPath}/Subscription/GetReferralDetails/${ownerId}?${params}`,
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
                const details = Array.isArray(data.referraldetails) ? data.referraldetails : [];
                setReferralData({
                    referralcode: data.referralcode || '',
                    pointsPerReferral: data.pointsPerReferral ?? 0,
                    totalreferralpoint: data.totalreferralpoint ?? 0,
                    redeemedpoint: data.redeemedpoint ?? 0,
                    referralpoint: data.referralpoint ?? 0,
                    referraldetails: details,
                });
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : details.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : (Math.ceil(details.length / pageSize) || 1));
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [token, ownerId, adminPanelBackendPath, translations, logoutUser, navigate, currentPage, pageSize]);

    useEffect(() => {
        if (ownerId) fetchReferralDetails();
    }, [fetchReferralDetails, ownerId]);

    const handleCopyReferralCode = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const code = referralData.referralcode?.trim();
        if (!code) return;
        try {
            await copyTextToClipboard(code);
            setAlertMessage(translations.referralcodecopied);
        } catch {
            setWarningMessage(
                translations.clipboardcopyfailed
                    ? `${translations.clipboardcopyfailed}\n\n${code}`
                    : translations.servererror,
            );
            setShowWarning(true);
        }
    };

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="Referral-container">
                <div className="referral-container">
                    <h6 className="referral-headingname">{translations.Referral}</h6>
                    <div className="referral-form-container">
                        <div className="referral-top-row">
                            <div className="referral-intro-card">
                                <ShareIcon className="referral-intro-icon" aria-hidden />
                                <p className="referral-description">{translations.referraldescription}</p>
                            </div>

                            <div className="referral-code-hero">
                                <span className="referral-code-hero__badge">{translations.yourreferralcode}</span>
                                <div className="referral-code-hero__body">
                                    <span className="referral-code-value" id="referralCode">
                                        {loading ? '—' : referralData.referralcode || '—'}
                                    </span>
                                    <Tooltip title={translations.copyreferralcode} arrow>
                                        <button
                                            type="button"
                                            className="referral-copy-btn"
                                            onClick={handleCopyReferralCode}
                                            disabled={!referralData.referralcode || loading}
                                            aria-label={translations.copyreferralcode}
                                        >
                                            <ContentCopyIcon fontSize="small" aria-hidden />
                                        </button>
                                    </Tooltip>
                                </div>
                            </div>
                        </div>

                        <div className="referral-stats-grid">
                            {statCards.map(({ key, label, value, Icon, highlight }) => (
                                <div
                                    key={key}
                                    className={`referral-stat-card${highlight ? ' referral-stat-card--highlight' : ''}`}
                                >
                                    <div className="referral-stat-card__icon-wrap">
                                        <Icon className="referral-stat-card__icon" aria-hidden />
                                    </div>
                                    <div className="referral-stat-card__content">
                                        <span className="referral-stat-label">{label}</span>
                                        <span className="referral-stat-value">
                                            {loading ? 0 : value}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <h6 className="referral-history-heading">{translations.referralhistory}</h6>
                        <div className="tablediv">
                            {loading ? (
                                <TableSkeleton columns={5} rows={8} />
                            ) : (
                                <table className="referraltable">
                                    <thead>
                                        <tr>
                                            <th>{translations.referredowner}</th>
                                            <th>{translations.email}</th>
                                            <th>{translations.referralpoints}</th>
                                            <th>{translations.status}</th>
                                            <th>{translations.date}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {referralData.referraldetails.length > 0 ? (
                                            referralData.referraldetails.map((row, index) => (
                                                <tr key={`${row.referralownerid}-${row.createdAt}-${index}`}>
                                                    <td>{row.referredOwnerName || '—'}</td>
                                                    <td>{row.referredOwnerEmail || '—'}</td>
                                                    <td>{row.referralpoint}</td>
                                                    <td>
                                                        <span
                                                            className={`status-badge ${getStatusClass(row.status)}`}
                                                        >
                                                            {getStatusLabel(row.status)}
                                                        </span>
                                                    </td>
                                                    <td>{row.createdAt || '—'}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={5}>{translations.noreferralsyet}</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            )}
                        </div>
                        {!loading && (
                            <Pagination
                                currentPage={currentPage}
                                totalPages={totalPages}
                                onPageChange={(page) => setCurrentPage(page)}
                                pageSizeOptions={[10, 15, 20, 50]}
                                selectedPageSize={pageSize}
                                onPageSizeChange={(size) => {
                                    setPageSize(size);
                                    setCurrentPage(1);
                                }}
                                totalRecords={totalRecords}
                            />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default Referral;