import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/System/HelpCenter/gethelpcenter.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useDebounce from '../../../Hooks/useDebounce';

const getRowTicketId = (row) => row.ticketid ?? '';
const getRowIssueName = (row) => row.issuename || '';
const getRowDescription = (row) => row.description || '';
const getRowDate = (row) => row.createdAt || '';

const GetHelpCenter = ({ searchValue = '' }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState('asc');
    const [helpCenterDetails, setHelpCenterDetails] = useState([]);

    const debouncedSearch = useDebounce(searchValue, 300);

    const getStatusLabel = useCallback(
        (status) => {
            const map = {
                Pending: translations.pending,
                Open: translations.open,
                Resolved: translations.resolved,
            };
            return map[status] || status;
        },
        [translations],
    );

    const getStatusClass = (status) => {
        const key = (status || '').toLowerCase();
        if (key === 'pending') return 'status-pending';
        if (key === 'open') return 'status-open';
        if (key === 'resolved') return 'status-resolved';
        return 'status-default';
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const fetchHelpCenterDetails = useCallback(async () => {
        if (!ownerId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: currentPage,
                limit: pageSize,
                ...(debouncedSearch && { search: debouncedSearch }),
                ...(sortColumn && { sortBy: sortColumn === 'date' ? 'createdAt' : sortColumn, order: sortDirection }),
            });
            const response = await fetch(
                `${adminPanelBackendPath}/System/GetHelpCenterByOwner/${ownerId}?${params}`,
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
                const list = data.helpCenterList;
                const records = Array.isArray(list) ? list : [];
                setHelpCenterDetails(records);
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : records.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : (Math.ceil(records.length / pageSize) || 1));
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
                setHelpCenterDetails([]);
                setTotalRecords(0);
                setTotalPages(1);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            setHelpCenterDetails([]);
            setTotalRecords(0);
            setTotalPages(1);
        } finally {
            setLoading(false);
        }
    }, [navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    useEffect(() => {
        fetchHelpCenterDetails();
    }, [fetchHelpCenterDetails]);

    const sortDetails = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) =>
        sortColumn !== column ? (
            <UnfoldMore fontSize="small" />
        ) : sortDirection === 'asc' ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );

    const handleTicketClick = (ticketId) => navigate(`/System/HelpCenterDetail/${ticketId}`);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={5} rows={8} />
                ) : (
                    <table className="helpcentertable">
                        <thead>
                            <tr>
                                <th onClick={() => sortDetails('ticketid')}>
                                    {translations.ticketid} {renderSortIcon('ticketid')}
                                </th>
                                <th className="col-issuename" onClick={() => sortDetails('issuename')}>
                                    {translations.issue} {renderSortIcon('issuename')}
                                </th>
                                <th className="col-description" onClick={() => sortDetails('description')}>
                                    {translations.description} {renderSortIcon('description')}
                                </th>
                                <th onClick={() => sortDetails('status')}>
                                    {translations.status} {renderSortIcon('status')}
                                </th>
                                <th onClick={() => sortDetails('date')}>
                                    {translations.date} {renderSortIcon('date')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {helpCenterDetails.length > 0 ? (
                                helpCenterDetails.map((row, index) => (
                                    <tr key={row._id || `${getRowTicketId(row)}-${index}`}>
                                        <td
                                            className="tdclick"
                                            onClick={() => row._id && handleTicketClick(row._id)}
                                        >
                                            <Tooltip title={translations.viewhelpcenterdetails} arrow>
                                                <span>#{getRowTicketId(row) || '—'}</span>
                                            </Tooltip>
                                        </td>
                                        <td
                                            className="col-issuename"
                                            title={getRowIssueName(row) || undefined}
                                        >
                                            {getRowIssueName(row) || '—'}
                                        </td>
                                        <td
                                            className="col-description"
                                            title={getRowDescription(row) || undefined}
                                        >
                                            {getRowDescription(row) || '—'}
                                        </td>
                                        <td>
                                            <span className={`status-badge ${getStatusClass(row.status)}`}>
                                                {getStatusLabel(row.status)}
                                            </span>
                                        </td>
                                        <td>{getRowDate(row) || '—'}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5}>{translations.nohelpcenterdetails}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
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
        </>
    );
};

export default GetHelpCenter;