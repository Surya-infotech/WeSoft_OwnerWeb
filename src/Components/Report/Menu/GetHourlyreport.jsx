import { AccessTime, ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import QueryStatsIcon from '@mui/icons-material/QueryStats';
import { useEffect, useMemo, useState } from 'react';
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
import '../../../Scss/Report/HourlyReport/gethourlyreport.scss';

const GetHourlyreport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [rows, setRows] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(12);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('hour');
    const [sortDirection, setSortDirection] = useState('asc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    const formatShortHour = (h) => {
        const ampm = h >= 12 ? 'PM' : 'AM';
        const formattedH = h % 12 === 0 ? 12 : h % 12;
        return `${formattedH} ${ampm}`;
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, selectedFiscalYear, selectedBranch, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetHourlyReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);

                    const hourlySummary = Array.isArray(result?.hourlySummary) ? result.hourlySummary : [];
                    const grandTotal = hourlySummary.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0);
                    const maxAmount = Math.max(...hourlySummary.map((s) => Number(s.totalAmount) || 0), 0);

                    const processedSlots = hourlySummary.map((s) => {
                        const totalAmount = Number(s.totalAmount) || 0;
                        return {
                            ...curDetails,
                            ...s,
                            totalSubtotal: s.totalSubtotalAmount ?? s.totalSubtotal ?? 0,
                            avgOrderValue: s.averageOrderValue ?? s.avgOrderValue ?? 0,
                            shortLabel: formatShortHour(s.hour),
                            isPeak: maxAmount > 0 && totalAmount === maxAmount,
                            percentage: grandTotal > 0 ? Number(((totalAmount / grandTotal) * 100).toFixed(2)) : 0,
                        };
                    });

                    setRows(processedSlots);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(processedSlots.length);
                        setTotalPages(Math.ceil(processedSlots.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || translations.servererror);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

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

    const visible = rows;

    const kpiSummary = useMemo(() => {
        let totalRevenue = 0;
        let totalOrders = 0;
        let peakHour = '-';
        let peakAmount = 0;
        const currDetails = rows[0] || currencyDetails || {};

        rows.forEach((row) => {
            const amount = Number(row.totalAmount) || 0;
            const orders = Number(row.totalOrders) || 0;
            totalRevenue += amount;
            totalOrders += orders;
            if (amount > peakAmount) {
                peakAmount = amount;
                peakHour = row.shortLabel || row.timeSlot;
            }
        });

        const activeHours = rows.filter((r) => (Number(r.totalAmount) || 0) > 0).length || rows.length || 1;
        const avgHourlySales = totalRevenue / activeHours;

        return {
            totalRevenue,
            totalOrders,
            peakHour,
            avgHourlySales,
            currencyDetails: currDetails,
        };
    }, [rows, currencyDetails]);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {!loading && (
                <div className="kpi-summary-cards">
                    <div className="kpi-card revenue">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.totalrevenue}</div>
                            <div className="kpi-value revenue">
                                {formatCurrencyFromDetails(kpiSummary.totalRevenue, kpiSummary.currencyDetails, reportTableCurrencyOptions)}
                            </div>
                        </div>
                        <div className="kpi-icon-box">
                            <AttachMoneyIcon />
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.totalorders}</div>
                            <div className="kpi-value highlight">{kpiSummary.totalOrders.toLocaleString()}</div>
                        </div>
                        <div className="kpi-icon-box">
                            <ShoppingBagIcon />
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.peaksaleshour}</div>
                            <div className="kpi-value primary">{kpiSummary.peakHour}</div>
                        </div>
                        <div className="kpi-icon-box">
                            <WhatshotIcon />
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.avghourlysales}</div>
                            <div className="kpi-value info">
                                {formatCurrencyFromDetails(kpiSummary.avgHourlySales, kpiSummary.currencyDetails, reportTableCurrencyOptions)}
                            </div>
                        </div>
                        <div className="kpi-icon-box">
                            <QueryStatsIcon />
                        </div>
                    </div>
                </div>
            )}

            {/* Tabular Breakdown */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={7} rows={8} />
            ) : (
                    <table className="hourlyreporttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('timeSlot')}>
                                    {translations.hourslot} {renderSortIcon('timeSlot')}
                                </th>
                                <th onClick={() => sortData('totalOrders')} className="text-end">
                                    {translations.totalorders} {renderSortIcon('totalOrders')}
                                </th>
                                <th onClick={() => sortData('totalSubtotal')} className="text-end">
                                    {translations.orderamount} {renderSortIcon('totalSubtotal')}
                                </th>
                                <th onClick={() => sortData('totalTax')} className="text-end">
                                    {translations.totaltax} {renderSortIcon('totalTax')}
                                </th>
                                <th onClick={() => sortData('totalAmount')} className="text-end">
                                    {translations.totalamount} {renderSortIcon('totalAmount')}
                                </th>
                                <th onClick={() => sortData('avgOrderValue')} className="text-end">
                                    {translations.avgordervalue || translations.averageordervalue} {renderSortIcon('avgOrderValue')}
                                </th>
                                <th onClick={() => sortData('percentage')} className="text-end">
                                    {translations.revenuepercentage} {renderSortIcon('percentage')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.length > 0 ? (
                                visible.map((row, index) => (
                                    <tr key={`${row.hour}-${index}`}>
                                        <td>
                                            <span className="time-slot-badge">
                                                <AccessTime fontSize="small" className="text-primary-color" />
                                                {row.timeSlot}
                                            </span>
                                            {row.isPeak && row.totalAmount > 0 && (
                                                <span className="peak-badge">{translations.peak}</span>
                                            )}
                                        </td>
                                        <td className="text-end">{row.totalOrders}</td>
                                        <td className="text-end">
                                            {formatCurrencyFromDetails(row.totalSubtotal, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">
                                            {formatCurrencyFromDetails(row.totalTax, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end font-semibold">
                                            {formatCurrencyFromDetails(row.totalAmount, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">
                                            {formatCurrencyFromDetails(row.avgOrderValue, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">{row.percentage}%</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7">{translations.norecordsfound}</td>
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
                pageSizeOptions={[12, 24]}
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

export default GetHourlyreport;
