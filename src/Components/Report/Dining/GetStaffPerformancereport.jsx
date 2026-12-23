import {
    AccessTime as AccessTimeIcon,
    ArrowDownward,
    ArrowUpward,
    AttachMoney as AttachMoneyIcon,
    EmojiEvents as EmojiEventsIcon,
    LocalOffer as LocalOfferIcon,
    Payments as PaymentsIcon,
    ReceiptLong as ReceiptLongIcon,
    ReportProblem as ReportProblemIcon,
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
import getTranslatedEmployeeRole from '../../../utils/getTranslatedEmployeeRole';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import DiscountSummaryCell from '../../Common/DiscountSummaryCell';
import '../../../Scss/Report/StaffPerformanceReport/getstaffperformancereport.scss';

const formatHoursText = (hoursVal = 0) => {
    const mins = Math.max(0, Math.round((Number(hoursVal) || 0) * 60));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
};

const EMPTY_KPIS = {
    totalStaffCount: 0,
    totalOrders: 0,
    totalSales: 0,
    totalGrossSales: 0,
    totalNetSales: 0,
    totalDiscountsIssued: 0,
    totalVoidCount: 0,
    totalVoidAmount: 0,
    totalRefundCount: 0,
    totalRefundAmount: 0,
    totalWorkedHours: 0,
    teamSalesPerLaborHour: 0,
    teamAvgTicketSize: 0,
    topPerformer: '-',
};

const GetStaffPerformancereport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    attribution = 'creator',
    onAttributionChange,
    roleFilter = 'all',
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId, token } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [currencyDetails, setCurrencyDetails] = useState({});
    const [kpis, setKpis] = useState(EMPTY_KPIS);
    const [rows, setRows] = useState([]);
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('netSales');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, debouncedSearch, attribution, roleFilter]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setTotalRecords(0);
                setTotalPages(1);
                setKpis(EMPTY_KPIS);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                    attribution,
                    role: roleFilter,
                });
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }

                const url = `${adminPanelBackendPath}/Owner/Report/GetStaffPerformanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    setCurrencyDetails(result?.currencyDetails || {});
                    setKpis(result?.kpis || EMPTY_KPIS);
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
    }, [
        navigate,
        logoutUser,
        ownerId,
        token,
        adminPanelBackendPath,
        selectedFiscalYear,
        selectedBranch,
        dateFilter.fromDate,
        dateFilter.toDate,
        currentPage,
        pageSize,
        debouncedSearch,
        sortColumn,
        sortDirection,
        attribution,
        roleFilter,
        translations.ownernotfound,
        translations.servererror,
    ]);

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

    const totalLossAmount = (kpis.totalVoidAmount || 0) + (kpis.totalRefundAmount || 0);
    const totalLossCount = (kpis.totalVoidCount || 0) + (kpis.totalRefundCount || 0);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Cards */}
            <div className="staff-kpi-grid">
                <div className="staff-kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.topperformer}</span>
                        <span className="kpi-value">{kpis.topPerformer && kpis.topPerformer !== 'N/A' ? kpis.topPerformer : '-'}</span>
                        <span className="kpi-subtext">
                            {attribution === 'cashier' ? translations.paymentcashier : translations.ordertaker}
                        </span>
                    </div>
                    <div className="kpi-icon-box highlight">
                        <EmojiEventsIcon />
                    </div>
                </div>
                <div className="staff-kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.netsales || translations.teamrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalNetSales ?? kpis.totalSales)}</span>
                        <span className="kpi-subtext">
                            {kpis.totalOrders} {translations.ordersserved} · {translations.avgticketsize}: {formatAmount(kpis.teamAvgTicketSize)}
                        </span>
                    </div>
                    <div className="kpi-icon-box primary">
                        <AttachMoneyIcon />
                    </div>
                </div>
                <div className="staff-kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.discountsissued}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalDiscountsIssued)}</span>
                        <span className="kpi-subtext">
                            {translations.grosssales}: {formatAmount(kpis.totalGrossSales)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <LocalOfferIcon />
                    </div>
                </div>
                <div className={`staff-kpi-card ${totalLossCount > 0 ? 'warning' : ''}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.voidsandrefunds}</span>
                        <span className="kpi-value">{formatAmount(totalLossAmount)}</span>
                        <span className="kpi-subtext">
                            {kpis.totalVoidCount || 0} {translations.void} · {kpis.totalRefundCount || 0} {translations.refund}
                        </span>
                    </div>
                    <div className={`kpi-icon-box ${totalLossCount > 0 ? 'warning' : ''}`}>
                        <ReportProblemIcon />
                    </div>
                </div>
                <div className="staff-kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.salesperhour}</span>
                        <span className="kpi-value">{formatAmount(kpis.teamSalesPerLaborHour)}</span>
                        <span className="kpi-subtext">
                            {translations.workedhours}: {formatHoursText(kpis.totalWorkedHours)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccessTimeIcon />
                    </div>
                </div>
            </div>

            {/* Attribution View Switcher Matching Driver Performance Report */}
            <div className="staff-tabs-wrapper" role="group" aria-label={translations.attributionmode}>
                <button
                    type="button"
                    className={`staff-tab-btn ${attribution === 'creator' ? 'active' : ''}`}
                    onClick={() => {
                        if (onAttributionChange) onAttributionChange('creator');
                        setCurrentPage(1);
                    }}
                >
                    <ReceiptLongIcon fontSize="small" />
                    {translations.ordertaker}
                </button>
                <button
                    type="button"
                    className={`staff-tab-btn ${attribution === 'cashier' ? 'active' : ''}`}
                    onClick={() => {
                        if (onAttributionChange) onAttributionChange('cashier');
                        setCurrentPage(1);
                    }}
                >
                    <PaymentsIcon fontSize="small" />
                    {translations.paymentcashier}
                </button>
            </div>

            {/* Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={10} rows={8} />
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
                                <th onClick={() => sortData('grossSales')}>
                                    {translations.grosssales} {renderSortIcon('grossSales')}
                                </th>
                                <th onClick={() => sortData('totalDiscountsIssued')}>
                                    {translations.discount} {renderSortIcon('totalDiscountsIssued')}
                                </th>
                                <th onClick={() => sortData('netSales')}>
                                    {translations.netsales || translations.revenue} {renderSortIcon('netSales')}
                                </th>
                                <th onClick={() => sortData('averageTicketValue')}>
                                    {translations.avgticketsize} {renderSortIcon('averageTicketValue')}
                                </th>
                                <th onClick={() => sortData('voidsAndRefunds')}>
                                    {translations.voidsandrefunds} {renderSortIcon('voidsAndRefunds')}
                                </th>
                                <th onClick={() => sortData('workedHours')}>
                                    {translations.workedhours} {renderSortIcon('workedHours')}
                                </th>
                                <th onClick={() => sortData('salesPerLaborHour')}>
                                    {translations.salesperhour} {renderSortIcon('salesPerLaborHour')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length > 0 ? (
                                rows.map((r, i) => {
                                    const rowLossAmount = (r.voidAmount || 0) + (r.refundAmount || 0);
                                    const rowLossCount = r.voidsAndRefundsCount ?? ((r.voidCount || 0) + (r.refundCount || 0));
                                    return (
                                        <tr key={r.employeeId || `${r.employeeName}-${i}`}>
                                            <td>
                                                <div className="font-semibold">{r.employeeName || '-'}</div>
                                                {r.role && (
                                                    <div className="staff-role-sub">
                                                        {getTranslatedEmployeeRole(r.role, translations) || r.role}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                <div>{r.totalOrders}</div>
                                                <div className="channel-sub-row">
                                                    {r.dineInOrders > 0 && (
                                                        <span className="channel-tag">{translations.dinein}: {r.dineInOrders}</span>
                                                    )}
                                                    {r.takeawayOrders > 0 && (
                                                        <span className="channel-tag">{translations.takeaway}: {r.takeawayOrders}</span>
                                                    )}
                                                    {r.deliveryOrders > 0 && (
                                                        <span className="channel-tag">{translations.delivery}: {r.deliveryOrders}</span>
                                                    )}
                                                    {r.quickOrders > 0 && (
                                                        <span className="channel-tag">{translations.quickorder}: {r.quickOrders}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>{r.totalItems}</td>
                                            <td>{formatAmount(r.grossSales)}</td>
                                            <td>
                                                <DiscountSummaryCell
                                                    data={r}
                                                    formatAmount={formatAmount}
                                                    translations={translations}
                                                    showMinus={false}
                                                />
                                            </td>
                                            <td className="font-semibold text-primary-color">
                                                {formatAmount(r.netSales ?? r.totalSales)}
                                            </td>
                                            <td>{formatAmount(r.averageTicketValue ?? r.avgTicketSize)}</td>
                                            <td>
                                                <div className={`fraud-watch-cell ${rowLossCount > 0 ? 'flagged' : ''}`}>
                                                    <span>{formatAmount(rowLossAmount)}</span>
                                                    <small>
                                                        {r.voidCount || 0} {translations.void} / {r.refundCount || 0} {translations.refund}
                                                    </small>
                                                </div>
                                            </td>
                                            <td>{formatHoursText(r.workedHours)}</td>
                                            <td className="font-semibold">{formatAmount(r.salesPerLaborHour)}</td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={10}>{translations.nostaffperformancefound}</td>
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