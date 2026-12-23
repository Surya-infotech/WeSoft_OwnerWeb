import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import { IconButton, Tooltip } from '@mui/material';
import moment from 'moment';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import SubscriberEmailModal from './SubscriberEmailModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Marketing/Subscribers/subscribers.scss';

const GetSubscribers = ({ searchValue = '', filterStatus = 'all', emailAllTrigger = 0 }) => {
    const { translations = {} } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();

    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const debouncedSearch = useDebounce(searchValue, 300);
    const [subscribers, setSubscribers] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('createdAt');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    // Selection & Email Modal States
    const [selectedSubscriberIds, setSelectedSubscriberIds] = useState([]);
    const [emailModalOpen, setEmailModalOpen] = useState(false);
    const [emailModalMode, setEmailModalMode] = useState('selected'); // 'all' | 'selected' | 'single'
    const [emailModalSingleSubscriber, setEmailModalSingleSubscriber] = useState(null);

    // Reset pagination to page 1 whenever search, filterStatus or pageSize changes
    useEffect(() => {
        setCurrentPage(1);
        setSelectedSubscriberIds([]);
    }, [debouncedSearch, filterStatus, pageSize]);

    // Clear selection when page changes
    useEffect(() => {
        setSelectedSubscriberIds([]);
    }, [currentPage]);

    // Listen to parent "Email All" button trigger
    useEffect(() => {
        if (emailAllTrigger > 0) {
            setEmailModalMode('all');
            setEmailModalSingleSubscriber(null);
            setEmailModalOpen(true);
        }
    }, [emailAllTrigger]);

    const fetchSubscribers = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams();
            params.append('page', String(currentPage));
            params.append('limit', String(pageSize));
            if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
            if (filterStatus && filterStatus !== 'all') params.append('status', filterStatus);
            if (sortColumn) {
                params.append('sortBy', sortColumn);
                params.append('order', sortDirection);
            }
            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/GetSubscribers/${ownerId}?${params.toString()}`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                const list = Array.isArray(data) ? data : (data.subscribers || []);
                setSubscribers(list);
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : list.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : Math.ceil((data.totalRecords || list.length) / pageSize) || 1);
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
                setSubscribers([]);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            setSubscribers([]);
        } finally {
            setLoading(false);
        }
    }, [currentPage, pageSize, debouncedSearch, filterStatus, sortColumn, sortDirection, navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations]);

    useEffect(() => {
        fetchSubscribers();
    }, [fetchSubscribers]);

    const sortSubscribers = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const handleToggleSelect = (id) => {
        setSelectedSubscriberIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const handleToggleSelectAll = () => {
        if (subscribers.length > 0 && selectedSubscriberIds.length === subscribers.length) {
            setSelectedSubscriberIds([]);
        } else {
            setSelectedSubscriberIds(subscribers.map((s) => s._id));
        }
    };

    const handleDeselectAll = () => {
        setSelectedSubscriberIds([]);
    };

    const handleOpenEmailModal = (mode, subscriber = null) => {
        setEmailModalMode(mode);
        setEmailModalSingleSubscriber(subscriber);
        setEmailModalOpen(true);
    };

    const isAllPageSelected = subscribers.length > 0 && selectedSubscriberIds.length === subscribers.length;
    const isIndeterminate = selectedSubscriberIds.length > 0 && selectedSubscriberIds.length < subscribers.length;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage('')} />}

            {loading ? (
                <TableSkeleton columns={6} rows={8} />
            ) : (
                <>
                    {/* Multi-selection Bar */}
                    {selectedSubscriberIds.length > 0 && (
                        <div className="subscribers-selection-bar">
                            <button
                                type="button"
                                className="selection-btn-email"
                                onClick={() => handleOpenEmailModal('selected')}
                            >
                                <MailOutlineIcon fontSize="small" />
                                <span>{translations.sendemail} ({selectedSubscriberIds.length})</span>
                            </button>
                            <button
                                type="button"
                                className="selection-btn-deselect"
                                onClick={handleDeselectAll}
                            >
                                {translations.deselect}
                            </button>
                        </div>
                    )}

                    <div className="tablediv subscribers-table-div">
                        <table className="subscriberstable">
                            <thead>
                                <tr>
                                    <th className="subscriber-checkbox-th">
                                        <input
                                            type="checkbox"
                                            className="subscriber-checkbox"
                                            checked={isAllPageSelected}
                                            ref={(el) => {
                                                if (el) el.indeterminate = isIndeterminate;
                                            }}
                                            onChange={handleToggleSelectAll}
                                            aria-label={translations.selectallsubscribers}
                                        />
                                    </th>
                                    <th onClick={() => sortSubscribers('email')}>
                                        {translations.email} {renderSortIcon('email')}
                                    </th>
                                    <th onClick={() => sortSubscribers('businessname')}>
                                        {translations.businessname} {renderSortIcon('businessname')}
                                    </th>
                                    <th onClick={() => sortSubscribers('status')}>
                                        {translations.status} {renderSortIcon('status')}
                                    </th>
                                    <th onClick={() => sortSubscribers('createdAt')}>
                                        {translations.subscribeddate} {renderSortIcon('createdAt')}
                                    </th>
                                    <th className="subscriber-action-th">
                                        {translations.action}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {subscribers.length > 0 ? (
                                    subscribers.map((sub) => {
                                        const createdFormatted = sub.createdAt
                                            ? moment(sub.createdAt).isValid()
                                                ? moment(sub.createdAt).format('DD MMM YYYY, hh:mm A')
                                                : sub.createdAt
                                            : '-';

                                        const isSubscribed = (sub.status || 'Subscribed').toLowerCase() === 'subscribed';
                                        const isSelected = selectedSubscriberIds.includes(sub._id);

                                        return (
                                            <tr
                                                key={sub._id || sub.subscriberid}
                                                className={isSelected ? 'subscriber-row--selected' : ''}
                                            >
                                                <td
                                                    className="subscriber-checkbox-td"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        className="subscriber-checkbox"
                                                        checked={isSelected}
                                                        onChange={() => handleToggleSelect(sub._id)}
                                                        aria-label={`Select ${sub.email}`}
                                                    />
                                                </td>
                                                <td>
                                                    <span className="subscriber-email-text">{sub.email}</span>
                                                </td>
                                                <td>
                                                    <strong>{sub.businessname || '-'}</strong>
                                                </td>
                                                <td>
                                                    <span className={`status-chip ${isSubscribed ? 'subscribed' : 'unsubscribed'}`}>
                                                        {isSubscribed ? translations.subscribed : translations.unsubscribed}
                                                    </span>
                                                </td>
                                                <td>{createdFormatted}</td>
                                                <td className="subscriber-action-td">
                                                    <div className="subscriber-actions-wrap action-buttons">
                                                        <Tooltip title={translations.replysendemail} arrow placement="top">
                                                            <IconButton
                                                                onClick={() => handleOpenEmailModal('single', sub)}
                                                                aria-label={translations.sendemail}
                                                                className="action-icon reply-icon"
                                                                size="small"
                                                            >
                                                                <MailOutlineIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="no-records-cell">
                                            {translations.nosubscribersfound || translations.nodatafound}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
                totalRecords={totalRecords}
            />

            {/* Email Composer Modal */}
            <SubscriberEmailModal
                open={emailModalOpen}
                onClose={() => setEmailModalOpen(false)}
                mode={emailModalMode}
                selectedSubscribers={
                    emailModalMode === 'single'
                        ? (emailModalSingleSubscriber ? [emailModalSingleSubscriber] : [])
                        : subscribers.filter((s) => selectedSubscriberIds.includes(s._id))
                }
                totalCount={totalRecords}
                onSuccess={(msg) => {
                    setSuccessMessage(msg);
                    setSelectedSubscriberIds([]);
                }}
                translations={translations}
            />
        </>
    );
};

export default GetSubscribers;
