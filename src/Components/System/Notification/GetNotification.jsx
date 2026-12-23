import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import UnfoldMore from '@mui/icons-material/UnfoldMore';
import DeleteIcon from '@mui/icons-material/Delete';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import SearchInput from '../../../Pages/Custom/SearchInput';
import '../../../Scss/System/Notification/getnotification.scss';

const notifySync = () => {
    try {
        window.dispatchEvent(new Event('savoryops_notification_received'));
    } catch { /* ignore */ }
};

const GetNotification = ({ searchValue, onSearchChange }) => {
    const navigate = useNavigate();
    const { logoutUser, token: authToken } = useAuth();
    const { translations = {} } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const token = authToken || localStorage.getItem(tokenname) || localStorage.getItem(managerTokenName);

    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [notificationList, setNotificationList] = useState([]);

    const debouncedSearch = useDebounce(searchValue, 300);
    // Pagination & sorting
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('createdAt');
    const [sortDirection, setSortDirection] = useState('desc');

    // Modals
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [clearAllModalOpen, setClearAllModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const fetchNotifications = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams();
            params.append('page', String(currentPage));
            params.append('limit', String(pageSize));
            if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
            if (sortColumn) {
                params.append('sortBy', sortColumn);
                params.append('order', sortDirection);
            }
            const response = await fetch(`${adminPanelBackendPath}/General/notifications?${params.toString()}`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok && data.success) {
                const list = data.notifications || [];
                setNotificationList(list);
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : list.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : Math.ceil((data.totalRecords || list.length) / pageSize) || 1);
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [token, navigate, logoutUser, adminPanelBackendPath, translations.servererror, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    const handleSort = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const handleMarkSingleAsRead = async (id) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/General/notifications/read/${id}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setNotificationList((prev) =>
                    prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
                );
                notifySync();
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleOpenDeleteModal = (item) => {
        setItemToDelete(item);
        setDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!itemToDelete?._id) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setIsDeleting(true);
            const response = await fetch(`${adminPanelBackendPath}/General/notifications/${itemToDelete._id}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setNotificationList((prev) => prev.filter((n) => n._id !== itemToDelete._id));
                setSuccessMessage(translations.deletesuccess);
                setDeleteModalOpen(false);
                setItemToDelete(null);
                notifySync();
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
        }
    };

    const handleConfirmClearAll = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setIsDeleting(true);
            const response = await fetch(`${adminPanelBackendPath}/General/notifications/clear-all`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setNotificationList([]);
                setSuccessMessage(translations.clearedsuccess);
                setClearAllModalOpen(false);
                notifySync();
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
        }
    };

    const handleNavigate = (item) => {
        if (!item.isRead) {
            handleMarkSingleAsRead(item._id);
        }
        if (item.url) {
            navigate(item.url);
        }
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage('')} />}

            {/* Top Toolbar */}
            <div className="notification-top-bar">
                <div className="notification-search-wrap">
                    <SearchInput
                        placeholder={translations.searchPlaceholder}
                        value={searchValue}
                        onChange={(e) => onSearchChange(e.target.value)}
                    />
                </div>
                <div className="notification-actions-wrap">
                    <button
                        type="button"
                        className="btn-clear-all"
                        onClick={() => setClearAllModalOpen(true)}
                        disabled={notificationList.length === 0}
                        title={translations.clearall}
                    >
                        <DeleteIcon fontSize="small" />
                        <span>{translations.clearall}</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <TableSkeleton columns={5} rows={8} />
            ) : (
                <div className="tablediv">
                    <table className="notificationstable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSort('type')} className="th-type">
                                    {translations.type} {renderSortIcon('type')}
                                </th>
                                <th onClick={() => handleSort('title')}>
                                    {translations.title} {renderSortIcon('title')}
                                </th>
                                <th onClick={() => handleSort('body')}>
                                    {translations.message} {renderSortIcon('body')}
                                </th>
                                <th onClick={() => handleSort('createdAt')} className="th-created">
                                    {translations.date} {renderSortIcon('createdAt')}
                                </th>
                                <th className="th-actions">
                                    {translations.action}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {notificationList.length > 0 ? (
                                notificationList.map((item) => (
                                    <tr key={item._id} className={item.isRead ? 'read-row' : 'unread-row'}>
                                        <td>
                                            <span className="notification-type-badge">
                                                {item.type || 'GENERAL'}
                                            </span>
                                        </td>
                                        <td>
                                            <div
                                                className="notification-title-cell"
                                                title={item.title}
                                                onClick={() => handleNavigate(item)}
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        handleNavigate(item);
                                                    }
                                                }}
                                            >
                                                {!item.isRead && <span className="notification-table-unread-dot" />}
                                                <span className="notification-title-text">{item.title}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="notification-body-cell" title={item.body}>
                                                {item.body}
                                            </div>
                                        </td>
                                        <td>
                                            <span className="notification-date-cell">
                                                {item.createdAtFormatted || item.createdAt || '-'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <DeleteButton
                                                    onClick={() => handleOpenDeleteModal(item)}
                                                    disabled={isDeleting}
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5">{translations.nodatafound}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Pagination */}
            {!loading && (
                <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    selectedPageSize={pageSize}
                    pageSizeOptions={[10, 15, 20, 50]}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={(newSize) => { setPageSize(newSize); setCurrentPage(1); }}
                    totalRecords={totalRecords}
                />
            )}

            {/* Single Delete Modal */}
            <DeleteModal
                open={deleteModalOpen}
                onClose={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
                onDelete={handleConfirmDelete}
                name={itemToDelete?.title || translations.Notification}
                headingname={translations.deletenotification}
                customMessage={translations.deletenotificationconfirm}
                isLoading={isDeleting}
            />

            {/* Clear All Modal */}
            <DeleteModal
                open={clearAllModalOpen}
                onClose={() => setClearAllModalOpen(false)}
                onDelete={handleConfirmClearAll}
                headingname={translations.clearall}
                customMessage={translations.clearallnotificationsconfirm}
                confirmText={translations.clearall}
                isLoading={isDeleting}
            />
        </>
    );
};

export default GetNotification;