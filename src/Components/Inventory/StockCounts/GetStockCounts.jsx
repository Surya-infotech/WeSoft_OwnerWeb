import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import { IconButton, Tooltip } from '@mui/material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import ViewButton from '../../../Pages/Custom/ViewButton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import useDebounce from '../../../Hooks/useDebounce';
import usePermissions from '../../../Hooks/usePermissions';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import { formatStaffDateTime } from '../../../utils/staffDateTimeFormat';
import '../../../Scss/Inventory/StockCounts/getstockcount.scss';

const GetStockCounts = ({
    searchValue = '',
    selectedFiscalYear,
    selectedBranch,
    statusFilter = 'all',
    fromDate = '',
    toDate = '',
    refreshKey = 0,
    onSummaryLoaded,
}) => {
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { canView, canAdd } = usePermissions();
    const navigate = useNavigate();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [loading, setLoading] = useState(true);
    const [sessions, setSessions] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState('desc');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [cancelTarget, setCancelTarget] = useState(null);
    const [isCancelling, setIsCancelling] = useState(false);
    const [miscSettings, setMiscSettings] = useState({
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'hh:mm A',
        timeZone: 'Asia/Kolkata',
    });

    const debouncedSearch = useDebounce(searchValue, 350);

    useEffect(() => {
        if (!ownerId || !token) return;
        const loadMisc = async () => {
            try {
                const res = await fetch(`${adminPanelBackendPath}/Owner/System/GetMiscSetting/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
                });
                const data = await res.json();
                if (res.ok && data) {
                    setMiscSettings({
                        dateFormat: data.dateFormat || data.dateformat || 'DD/MM/YYYY',
                        timeFormat: data.timeFormat || data.timeformat || 'hh:mm A',
                        timeZone: data.timeZone || data.timezone || 'Asia/Kolkata',
                    });
                }
            } catch {
                /* ignore */
            }
        };
        loadMisc();
    }, [ownerId, token, adminPanelBackendPath]);

    const sortSessions = (column) => {
        const dir = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(dir);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const fetchSessions = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) {
                params.append('search', debouncedSearch.trim());
            }
            if (selectedFiscalYear) {
                params.append('fiscalyearid', String(selectedFiscalYear));
            }
            if (statusFilter && statusFilter !== 'all') {
                params.append('status', statusFilter);
            }
            if (fromDate) params.append('fromDate', fromDate);
            if (toDate) params.append('toDate', toDate);
            if (sortColumn) {
                params.append('sortBy', sortColumn);
                params.append('order', sortDirection);
            }

            const branchSeg = selectedBranch ? `/${selectedBranch}` : '';
            const url = `${adminPanelBackendPath}/Owner/Inventory/GetStockCounts/${ownerId}${branchSeg}?${params.toString()}`;
            const response = await fetch(url, {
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
                const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
                setSessions(list);
                setTotalRecords(typeof data?.totalRecords === 'number' ? data.totalRecords : list.length);
                setTotalPages(typeof data?.totalPages === 'number' ? data.totalPages || 1 : Math.ceil(list.length / pageSize) || 1);
                onSummaryLoaded?.(list, typeof data?.totalRecords === 'number' ? data.totalRecords : list.length);
            } else {
                setSessions([]);
                setTotalRecords(0);
                setTotalPages(1);
                onSummaryLoaded?.([], 0);
            }
        } catch (err) {
            console.error('Error fetching stock counts:', err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [
        token,
        logoutUser,
        navigate,
        currentPage,
        pageSize,
        debouncedSearch,
        selectedFiscalYear,
        selectedBranch,
        statusFilter,
        fromDate,
        toDate,
        sortColumn,
        sortDirection,
        adminPanelBackendPath,
        ownerId,
        onSummaryLoaded,
        translations.servererror,
    ]);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions, refreshKey]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, selectedBranch, selectedFiscalYear, statusFilter, fromDate, toDate]);

    const handleConfirmCancel = async () => {
        if (!cancelTarget) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setIsCancelling(true);
            const targetId = cancelTarget._id || cancelTarget.countid;
            const res = await fetch(`${adminPanelBackendPath}/Owner/Inventory/CancelStockCount/${ownerId}/${targetId}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({}),
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                setAlertMessage(translations.stockcountcancelled);
                setCancelTarget(null);
                fetchSessions();
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsCancelling(false);
        }
    };

    const getScopeLabel = (row) => {
        switch (row.scopeType) {
            case 'CATEGORY':
                return row.categoryname ? `${translations.bycategory}: ${row.categoryname}` : translations.bycategory;
            case 'LOW_STOCK':
                return translations.lowstock;
            case 'CUSTOM':
                return translations.customselection;
            default:
                return translations.fullbranch;
        }
    };

    const getStatusLabel = (st) => {
        switch (st) {
            case 'DRAFT':
                return translations.draft;
            case 'IN_PROGRESS':
                return translations.inprogress;
            case 'PENDING_APPROVAL':
                return translations.pendingapproval;
            case 'COMPLETED':
                return translations.completed;
            case 'CANCELLED':
                return translations.cancelled;
            default:
                return st || '-';
        }
    };

    const formatVarianceCost = (row) => {
        if (row.expectedHidden) {
            return <span className="sc-variance-badge is-hidden">{translations.blindcount}</span>;
        }
        const net = Number(row?.summary?.netVarianceValue || 0);
        if (Math.abs(net) < 0.01) {
            return <span className="sc-variance-badge is-match">{formatCurrencyFromDetails(0, row)}</span>;
        }
        const prefix = net > 0 ? '+' : '-';
        const cls = net > 0 ? 'is-surplus' : 'is-shortage';
        return (
            <span className={`sc-variance-badge ${cls}`}>
                {prefix}{formatCurrencyFromDetails(Math.abs(net), row)}
            </span>
        );
    };

    const canCountStock = canAdd('inventoryStockCount') || canView('inventory_stock_count');

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <DeleteModal
                open={Boolean(cancelTarget)}
                onClose={() => setCancelTarget(null)}
                onDelete={handleConfirmCancel}
                headingname={translations.cancelstockcount}
                customMessage={
                    <p>
                        {translations.cancelstockcountconfirm} <strong>{cancelTarget?.countNo || ''}</strong>?
                    </p>
                }
                confirmText={translations.cancelstockcount}
                cancelText={translations.close}
                isLoading={isCancelling}
            />

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={7} rows={8} />
                ) : (
                    <table className="stockcounttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortSessions('countNo')}>
                                    {translations.countnumber} {renderSortIcon('countNo')}
                                </th>
                                <th>{translations.scopetype}</th>
                                <th>{translations.progress}</th>
                                <th>{translations.netvariance}</th>
                                <th onClick={() => sortSessions('status')}>
                                    {translations.status} {renderSortIcon('status')}
                                </th>
                                <th onClick={() => sortSessions('createdAt')}>
                                    {translations.createdby} &amp; {translations.date} {renderSortIcon('createdAt')}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sessions.length > 0 ? (
                                sessions.map((row) => {
                                    const total = Number(row?.summary?.totalItems || 0);
                                    const counted = Number(row?.summary?.countedItems || 0);
                                    const pct = total > 0 ? Math.min(100, Math.round((counted / total) * 100)) : 0;
                                    const isEditable = row.status === 'DRAFT' || row.status === 'IN_PROGRESS';
                                    const canCancel = isEditable || row.status === 'PENDING_APPROVAL';
                                    const rowTargetId = row._id || row.countid;

                                    return (
                                        <tr key={row._id || row.countid}>
                                            <td
                                                className="tdclick fw-semibold"
                                                onClick={() => navigate(`/Inventory/StockCounts/${rowTargetId}`)}
                                            >
                                                <div className="d-flex align-items-center gap-2">
                                                    <span>{row.countNo}</span>
                                                    {row.blindCount && (
                                                        <span className="sc-status-pill status-blind">{translations.blindcount}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td><span className="sc-scope-badge">{getScopeLabel(row)}</span></td>
                                            <td>
                                                <div className="sc-progress-cell">
                                                    <span className="sc-progress-text">{counted} / {total} ({pct}%)</span>
                                                    <div className="sc-progress-track">
                                                        <div className="sc-progress-fill" style={{ width: `${pct}%` }} />
                                                    </div>
                                                </div>
                                            </td>
                                            <td>{formatVarianceCost(row)}</td>
                                            <td>
                                                <span className={`sc-status-pill status-${String(row.status || '').toLowerCase()}`}>
                                                    {getStatusLabel(row.status)}
                                                </span>
                                            </td>
                                            <td>
                                                <div>{row.startedByName || '-'}</div>
                                                <small className="sc-muted-text">
                                                    {formatStaffDateTime(row.createdAt, miscSettings.dateFormat, miscSettings.timeFormat, miscSettings.timeZone)}
                                                </small>
                                            </td>
                                            <td>
                                                <div className="d-flex align-items-center gap-1">
                                                    {isEditable && canCountStock ? (
                                                        <Tooltip title={translations.scantocount} arrow>
                                                            <IconButton
                                                                size="small"
                                                                className="edit-icon"
                                                                onClick={() => navigate(`/Inventory/StockCounts/${rowTargetId}`)}
                                                            >
                                                                <QrCodeScannerIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    ) : (
                                                        <ViewButton
                                                            onClick={() => navigate(`/Inventory/StockCounts/${rowTargetId}`)}
                                                        />
                                                    )}
                                                    {canCancel && (
                                                        <Tooltip title={translations.cancel} arrow>
                                                            <IconButton
                                                                size="small"
                                                                className="delete-icon"
                                                                onClick={() => setCancelTarget(row)}
                                                            >
                                                                <CancelOutlinedIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="7">{translations.norecordfound}</td>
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
        </>
    );
};

export default GetStockCounts;