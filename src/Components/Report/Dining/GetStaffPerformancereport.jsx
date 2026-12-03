import {
    ArrowDownward,
    ArrowUpward,
    AttachMoney as AttachMoneyIcon,
    EmojiEvents as EmojiEventsIcon,
    ShoppingBag as ShoppingBagIcon,
    TrendingUp as TrendingUpIcon,
    UnfoldMore,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/StaffPerformanceReport/getstaffperformancereport.scss';

const GetStaffPerformancereport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [currencyDetails, setCurrencyDetails] = useState({});
    const [kpis, setKpis] = useState({
        totalStaffCount: 0,
        totalOrders: 0,
        totalSales: 0,
        teamAvgTicketSize: 0,
        topPerformer: '-',
    });
    const [rows, setRows] = useState([]);
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalSales');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setTotalRecords(0);
                setTotalPages(1);
                setKpis({
                    totalStaffCount: 0,
                    totalOrders: 0,
                    totalSales: 0,
                    teamAvgTicketSize: 0,
                    topPerformer: '-',
                });
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetStaffPerformanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    setCurrencyDetails(result?.currencyDetails || {});
                    setKpis(result?.kpis || {
                        totalStaffCount: 0,
                        totalOrders: 0,
                        totalSales: 0,
                        teamAvgTicketSize: 0,
                        topPerformer: '-',
                    });
                    const staffList = Array.isArray(result?.staffSummary) ? result.staffSummary : [];
                    setRows(staffList);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : staffList.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || staffList.length) / pageSize) || 1);
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    const formatAmount = (val) => formatCurrencyFromDetails(val || 0, currencyDetails, reportTableCurrencyOptions);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Cards */}
            <div className="staff-kpi-grid">
                <div className="staff-kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.topperformer}</span>
                        <span className="kpi-value">{kpis.topPerformer && kpis.topPerformer !== 'N/A' ? kpis.topPerformer : '-'}</span>
                    </div>
                    <div className="kpi-icon-box highlight">
                        <EmojiEventsIcon />
                    </div>
                </div>
                <div className="staff-kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.teamrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalSales)}</span>
                    </div>
                    <div className="kpi-icon-box primary">
                        <AttachMoneyIcon />
                    </div>
                </div>
                <div className="staff-kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.ordersserved}</span>
                        <span className="kpi-value">{kpis.totalOrders}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ShoppingBagIcon />
                    </div>
                </div>
                <div className="staff-kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.avgticketsize}</span>
                        <span className="kpi-value">{formatAmount(kpis.teamAvgTicketSize)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="staffperformancetable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('employeeName')}>
                                    {translations.staffname} {renderSortIcon('employeeName')}
                                </th>
                                <th onClick={() => sortData('totalOrders')}>
                                    {translations.ordersserved} {renderSortIcon('totalOrders')}
                                </th>
                                <th onClick={() => sortData('totalItems')}>
                                    {translations.totalitems} {renderSortIcon('totalItems')}
                                </th>
                                <th onClick={() => sortData('dineInOrders')}>
                                    {translations.dinein} {renderSortIcon('dineInOrders')}
                                </th>
                                <th onClick={() => sortData('takeawayOrders')}>
                                    {translations.takeaway} {renderSortIcon('takeawayOrders')}
                                </th>
                                <th onClick={() => sortData('deliveryOrders')}>
                                    {translations.delivery} {renderSortIcon('deliveryOrders')}
                                </th>
                                <th onClick={() => sortData('totalSales')}>
                                    {translations.revenue} {renderSortIcon('totalSales')}
                                </th>
                                <th onClick={() => sortData('avgTicketSize')}>
                                    {translations.avgticketsize} {renderSortIcon('avgTicketSize')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length > 0 ? (
                                rows.map((r, i) => (
                                    <tr key={r.employeeId || i}>
                                        <td className="font-semibold">{r.employeeName || '-'}</td>
                                        <td>{r.totalOrders}</td>
                                        <td>{r.totalItems}</td>
                                        <td>{r.dineInOrders}</td>
                                        <td>{r.takeawayOrders}</td>
                                        <td>{r.deliveryOrders}</td>
                                        <td className="font-semibold text-primary-color">
                                            {formatAmount(r.totalSales)}
                                        </td>
                                        <td>{formatAmount(r.avgTicketSize)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={8}>{translations.nostaffperformancefound}</td>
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
                pageSizeOptions={[10, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetStaffPerformancereport;