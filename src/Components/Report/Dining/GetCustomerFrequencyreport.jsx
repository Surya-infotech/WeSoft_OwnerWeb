import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import Tooltip from '@mui/material/Tooltip';
import PeopleIcon from '@mui/icons-material/People';
import LoopIcon from '@mui/icons-material/Loop';
import StarIcon from '@mui/icons-material/Star';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import usePermissions from '../../../Hooks/usePermissions';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/CustomerFrequencyReport/getcustomerfrequencyreport.scss';

const GetCustomerFrequencyreport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { canView } = usePermissions();
    const canViewCustomer = canView('customer');
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [rows, setRows] = useState([]);
    const [kpis, setKpis] = useState({
        totalCustomers: 0,
        repeatCount: 0,
        repeatRate: 0,
        vipCount: 0,
        atRiskCount: 0,
        churnedCount: 0,
        avgLTV: 0,
    });
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [selectedSegment, setSelectedSegment] = useState('All');
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalSpend');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, debouncedSearch, selectedSegment]);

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
                let url = `${adminPanelBackendPath}/Owner/Report/GetCustomerFrequencyReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (selectedSegment && selectedSegment !== 'All') params.append('segment', selectedSegment);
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
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setKpis(result?.kpis || {});

                    const summary = (result?.customerFrequencySummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setRows(summary);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : result?.kpis?.totalCustomers || summary.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || summary.length) / pageSize) || 1);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedSegment]);

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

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

    const handleOpenCustomer360 = (row) => {
        if (row?.customerMongoId) {
            navigate(`/Management/Customer/${row.customerMongoId}`);
            return;
        }
        const cid = row?.customerid != null && Number(row.customerid) > 0 ? Number(row.customerid) : 0;
        const phoneParam = row?.phone && row.phone !== '-' ? `?phone=${encodeURIComponent(row.phone)}` : '';
        if (!cid && !phoneParam) return;
        navigate(`/Management/Customer/${cid}${phoneParam}`);
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {/* RFM & Retention KPI Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalcustomers}</span>
                        <span className="kpi-value">{kpis.totalCustomers}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <PeopleIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.repeatrate}</span>
                        <span className="kpi-value">{kpis.repeatRate}%</span>
                    </div>
                    <div className="kpi-icon-box">
                        <LoopIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.vipguests}</span>
                        <span className="kpi-value">{kpis.vipCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <StarIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.atriskguests}</span>
                        <span className="kpi-value text-warning">{kpis.atRiskCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.churnedguests}</span>
                        <span className="kpi-value text-danger">{kpis.churnedCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <PersonOffIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.avglifetimevalue}</span>
                        <span className="kpi-value">{formatAmount(kpis.avgLTV || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <MonetizationOnIcon />
                    </div>
                </div>
            </div>

            {loading ? (
                <TableSkeleton columns={9} rows={8} />
            ) : (
                <>
                    {/* RFM Segment Tabs */}
                    <div className="segment-filter-tabs">
                        {['All', 'VIP', 'Regular', 'New', 'At Risk', 'Churned'].map((seg) => (
                            <button
                                key={seg}
                                type="button"
                                className={`segment-tab-btn ${selectedSegment === seg ? 'active' : ''}`}
                                onClick={() => { setSelectedSegment(seg); setCurrentPage(1); }}
                            >
                                {seg === 'All'
                                    ? `${translations.allguests} (${rows.length})`
                                    : (translations[`segment${String(seg || '').toLowerCase().replace(/\s+/g, '')}`] || seg)}
                            </button>
                        ))}
                    </div>

                    <div className="tablediv">
                        <table className="customerfrequencytable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('customername')}>
                                        {translations.Customer} {renderSortIcon('customername')}
                                    </th>
                                    <th onClick={() => sortData('phone')}>
                                        {translations.phone} {renderSortIcon('phone')}
                                    </th>
                                    <th onClick={() => sortData('segment')}>
                                        {translations.guestsegment} {renderSortIcon('segment')}
                                    </th>
                                    <th onClick={() => sortData('totalOrders')}>
                                        {translations.totalorders} {renderSortIcon('totalOrders')}
                                    </th>
                                    <th onClick={() => sortData('totalSpend')}>
                                        {translations.totalspend} {renderSortIcon('totalSpend')}
                                    </th>
                                    <th onClick={() => sortData('averageOrderValue')}>
                                        {translations.avgordervalue} {renderSortIcon('averageOrderValue')}
                                    </th>
                                    <th onClick={() => sortData('firstOrderDate')}>
                                        {translations.firstvisit} {renderSortIcon('firstOrderDate')}
                                    </th>
                                    <th onClick={() => sortData('lastOrderDate')}>
                                        {translations.lastvisit} {renderSortIcon('lastOrderDate')}
                                    </th>
                                    <th onClick={() => sortData('daysSinceLastOrder')}>
                                        {translations.dayssincelastorder} {renderSortIcon('daysSinceLastOrder')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length > 0 ? (
                                    rows.map((row, idx) => {
                                        const canOpen360 = canViewCustomer && (Boolean(row.customerMongoId) || (row.customerid != null && Number(row.customerid) > 0) || (row.phone && row.phone !== '-'));
                                        return (
                                        <tr key={row.customerid || row.customername || idx}>
                                            <td className="font-semibold">
                                                {canOpen360 ? (
                                                    <Tooltip title={translations.view360profile} arrow>
                                                        <span
                                                            className="tdclick"
                                                            onClick={() => handleOpenCustomer360(row)}
                                                        >
                                                            {row.customername}
                                                        </span>
                                                    </Tooltip>
                                                ) : (
                                                    row.customername
                                                )}
                                            </td>
                                            <td>{row.phone}</td>
                                            <td>
                                                <span className={`segment-badge ${row.segment === 'At Risk' ? 'At-Risk' : row.segment}`}>
                                                    {row.segment === 'VIP' && `👑 ${translations.segmentvip}`}
                                                    {row.segment === 'Regular' && `🔁 ${translations.segmentregular}`}
                                                    {row.segment === 'New' && `✨ ${translations.segmentnew}`}
                                                    {row.segment === 'At Risk' && `⚠️ ${translations.segmentatrisk}`}
                                                    {row.segment === 'Churned' && `💤 ${translations.segmentchurned}`}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>{row.totalOrders}</strong>
                                            </td>
                                            <td className="font-semibold text-primary-color">
                                                {formatAmount(row.totalSpend)}
                                            </td>
                                            <td>{formatAmount(row.averageOrderValue)}</td>
                                            <td>{row.firstOrderDate}</td>
                                            <td>{row.lastOrderDate}</td>
                                            <td className={row.daysSinceLastOrder > 120 ? 'text-danger-color' : (row.daysSinceLastOrder > 60 ? 'text-warning-color' : '')}>
                                                {row.daysSinceLastOrder} {translations.daysago}
                                            </td>
                                        </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="9" className="text-center">{translations.norecordsfound}</td>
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
                        onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
                        totalRecords={totalRecords}
                    />
                </>
            )}
        </>
    );
};

export default GetCustomerFrequencyreport;