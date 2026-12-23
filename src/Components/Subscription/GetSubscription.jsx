import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import { Visibility, Download, ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { IconButton, Tooltip, CircularProgress } from '@mui/material';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import LoadingSpinner from '../../Pages/Custom/LoadingSpinner';
import Pagination from '../../Pages/Custom/Pagination';
import WarningModal from '../../Pages/Custom/WarningModal';
import "../../Scss/Pages/Subscription/getsubscription.scss";
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { formatCurrencyWithConfig, formatDuration } from '../../utils/PlanUtils';
import { downloadSubscriptionInvoicePdf } from '../../utils/downloadSubscriptionInvoice';
import { fetchInvoiceSettings } from '../../utils/invoiceSettingUtils';
import AlertMessage from '../../Pages/Custom/AlertMessage';

const GetSubscription = () => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [currentPlanData, setCurrentPlanData] = useState(null);
    const [subscriptions, setSubscriptions] = useState([]);
    const [currency, setCurrency] = useState(null);
    const [isCancelling, setIsCancelling] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("desc");
    const token = localStorage.getItem(tokenname);

    const fetchSubscriptions = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: currentPage,
                limit: pageSize,
                filterType: 'paid',
                ...(sortColumn && { sortBy: sortColumn, order: sortDirection }),
            });
            const response = await fetch(`${adminPanelBackendPath}/Subscription/GetSubscriptionHistory/${ownerId}?${params}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();

            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                const list = Array.isArray(data.subscriptionHistory)
                    ? data.subscriptionHistory
                    : [];
                setSubscriptions(list);
                setCurrency(data.currency || null);
                if (data.currentPlan !== undefined) {
                    setCurrentPlanData(data.currentPlan);
                } else {
                    const active = list.find((s) => (s.status || '').toLowerCase() === 'active');
                    setCurrentPlanData(active || null);
                }
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : list.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : (Math.ceil(list.length / pageSize) || 1));
            }
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound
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
    }, [navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection]);

    useEffect(() => {
        fetchSubscriptions();
    }, [fetchSubscriptions]);

    const sortSubscriptions = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) {
            return <UnfoldMore fontSize="small" className="sort-icon" />;
        }
        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" className="sort-icon" />
        ) : (
            <ArrowDownward fontSize="small" className="sort-icon" />
        );
    };

    const currentPlan = currentPlanData || (Array.isArray(subscriptions) ? subscriptions.find((subscription) =>
        (subscription.status || '').toLowerCase() === 'active'
    ) : null);

    const subscriptionList = Array.isArray(subscriptions) ? subscriptions : [];
    const noSubscriptionHistory = subscriptionList.length === 0;
    const currentPlanEmptyMessage = noSubscriptionHistory
        ? translations.nopurchasedplanfound
        : translations.nocurrentplan;

    const getStatusTranslation = (status) => {
        const statusLower = (status || '').toLowerCase();
        const statusTranslations = {
            'active': translations.active,
            'expired': translations.expired,
            'cancelled': translations.cancelled
        };
        return statusTranslations[statusLower] || status;
    };

    const handleViewSubscription = (subscription) => {
        const subscriptionId = subscription._id;
        if (subscriptionId) {
            navigate(`/System/SubscriptionDetail/${subscriptionId}`);
        } else {
            setWarningMessage(translations.subscriptionnotfound);
            setShowWarning(true);
        }
    };

    const handleDownloadInvoice = async (subscription) => {
        const subscriptionId = subscription._id;
        if (!subscriptionId) {
            setWarningMessage(translations.subscriptionnotfound);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        setDownloadingId(subscriptionId);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Subscription/GetSubscriptionById/${subscriptionId}`,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                },
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const subscriptionData = result.subscription || result;
                if (!subscriptionData?.planname && !subscriptionData?._id) {
                    setWarningMessage(translations.nodatafound);
                    setShowWarning(true);
                    return;
                }
                const invoiceSettings = await fetchInvoiceSettings(adminPanelBackendPath);
                await downloadSubscriptionInvoicePdf({
                    subscription: subscriptionData,
                    currency: result.currency || currency,
                    translations,
                    adminPanelBackendPath,
                    invoiceSettings,
                });
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Subscription not found': translations.subscriptionnotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setDownloadingId(null);
        }
    };

    const handleCancelPlan = async () => {
        if (!currentPlan) {
            setWarningMessage(translations.noactiveplanfound);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setIsCancelling(true);
            const subscriptionId = currentPlan._id || currentPlan.id;

            const response = await fetch(`${adminPanelBackendPath}/Subscription/CancelPlan/${ownerId}/${subscriptionId}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setSuccessMessage(translations.plancancelledsuccessfully);
                await fetchSubscriptions();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Subscription history not found for this owner": translations.Subscriptionhistorynotfoundforthisowner,
                    "Subscription is already cancelled": translations.subscriptionalreadycancelled,
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsCancelling(false);
        }
    };

    if (loading) {
        return <LoadingSpinner type="detail" />;
    }

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="current-plan-details">
            <div className="current-plan-card">
                {currentPlan ? (
                    <div className="current-plan-content current-plan-content--has-plan">
                        <div className="current-plan-left">
                            <div className="current-plan-head">
                                <h2 className="current-plan-title">
                                    {currentPlan.planname}
                                </h2>
                                <span className="current-plan-badge">
                                    {translations.currentplan}
                                </span>
                            </div>
                            {currentPlan.plantype !== 'limited' && (
                                <p className="current-plan-expiry">
                                    <EventOutlinedIcon
                                        className="current-plan-expiry-icon"
                                        aria-hidden
                                    />
                                    <span className="current-plan-expiry-label">
                                        {translations.expiredon}
                                    </span>
                                    <span className="current-plan-expiry-value">
                                        {currentPlan.expiredAtFormatted || '—'}
                                        {currentPlan.timezone ? (
                                            <span className="current-plan-tz">
                                                {' '}
                                                {currentPlan.timezone}
                                            </span>
                                        ) : null}
                                    </span>
                                </p>
                            )}
                        </div>
                        <div className="current-plan-right">
                            <button
                                type="button"
                                className="upgrade-plan-btn"
                                onClick={() => navigate('/System/PlanList')}
                            >
                                {translations.upgradeplan}
                            </button>
                            {currentPlan.plantype === 'paid' && (
                                <button
                                    type="button"
                                    className="cancel-plan-btn"
                                    onClick={handleCancelPlan}
                                    disabled={isCancelling}
                                >
                                    {isCancelling
                                        ? translations.processing
                                        : translations.cancelplan}
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="current-plan-content current-plan-content--empty">
                        <div className="current-plan-empty-inner">
                            <p className="current-plan-empty-title">
                                {currentPlanEmptyMessage}
                            </p>
                            <button
                                type="button"
                                className="purchase-plan-btn"
                                onClick={() => navigate('/System/PlanList')}
                            >
                                {translations.purchaseplan}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
        <div className="tablediv">
            <table className="subscriptiontable">
                <thead>
                    <tr>
                        <th onClick={() => sortSubscriptions("planname")} className="sortable">
                            {translations.Plan} {renderSortIcon("planname")}
                        </th>
                        <th onClick={() => sortSubscriptions("duration")} className="sortable">
                            {translations.duration} {renderSortIcon("duration")}
                        </th>
                        <th onClick={() => sortSubscriptions("purchasedAt")} className="sortable">
                            {translations.startdate} {renderSortIcon("purchasedAt")}
                        </th>
                        <th onClick={() => sortSubscriptions("expiredAt")} className="sortable">
                            {translations.enddate} {renderSortIcon("expiredAt")}
                        </th>
                        <th onClick={() => sortSubscriptions("totalamount")} className="sortable">
                            {translations.totalamount} {renderSortIcon("totalamount")}
                        </th>
                        <th onClick={() => sortSubscriptions("status")} className="sortable">
                            {translations.status} {renderSortIcon("status")}
                        </th>
                        <th> {translations.action} </th>
                    </tr>
                </thead>
                <tbody>
                    {subscriptions.length > 0 ? (
                        subscriptions.map((subscription) => {
                            const totalAmount = Number(subscription.totalamount) || 0;
                            return (
                                <tr key={subscription._id}>
                                    <td> {subscription.planname} </td>
                                    <td>
                                        {subscription.duration && subscription.durationvalue
                                            ? formatDuration(subscription.durationvalue, subscription.duration, translations)
                                            : subscription.duration || '-'}
                                    </td>
                                    <td>{subscription.purchasedAtFormatted || '-'} {subscription.timezone || ''}</td>
                                    <td>{subscription.expiredAtFormatted || '-'} {subscription.timezone || ''}</td>
                                    <td>{formatCurrencyWithConfig(totalAmount, currency)}</td>
                                    <td>
                                        <span className={`status-badge ${subscription.status?.toLowerCase() === 'active' ? 'status-active' :
                                            subscription.status?.toLowerCase() === 'expired' ? 'status-expired' :
                                                subscription.status?.toLowerCase() === 'cancelled' ? 'status-cancelled' : 'status-default'
                                            }`}>
                                            {getStatusTranslation(subscription.status)}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="action-buttons">
                                            <Tooltip title={translations.view}>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => handleViewSubscription(subscription)}
                                                    className="action-icon view-icon"
                                                    aria-label={translations.view}
                                                >
                                                    <Visibility fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title={translations.downloadinvoice}>
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleDownloadInvoice(subscription)}
                                                        className="action-icon download-icon"
                                                        aria-label={translations.downloadinvoice}
                                                        disabled={downloadingId === subscription._id}
                                                    >
                                                        {downloadingId === subscription._id ? (
                                                            <CircularProgress size={18} color="inherit" />
                                                        ) : (
                                                            <Download fontSize="small" />
                                                        )}
                                                    </IconButton>
                                                </span>
                                            </Tooltip>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })
                    ) : (
                        <tr>
                            <td colSpan="7">{translations.nopurchasedplanfound}</td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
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
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetSubscription;