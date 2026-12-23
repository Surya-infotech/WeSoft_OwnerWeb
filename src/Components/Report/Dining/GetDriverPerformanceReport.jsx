import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import SpeedIcon from '@mui/icons-material/Speed';
import AssignmentIcon from '@mui/icons-material/Assignment';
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
import '../../../Scss/Report/DriverPerformanceReport/driverperformancereport.scss';

const GetDriverPerformanceReport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [driverList, setDriverList] = useState([]);
    const [ordersList, setOrdersList] = useState([]);
    const [kpis, setKpis] = useState({
        totalDeliveryOrders: 0,
        totalDelivered: 0,
        activeDriversCount: 0,
        fleetAvgTransitMinutes: 0,
        overallCompletionRate: 0,
        overallOnTimeRate: 0,
    });
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };

    const debouncedSearch = useDebounce(searchValue, 300);
    const [activeTab, setActiveTab] = useState('drivers'); // 'drivers' or 'orders'
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('deliveredCount');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, debouncedSearch, activeTab]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setDriverList([]);
                setOrdersList([]);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetDriverPerformanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                params.append('activeTab', activeTab);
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
                    setKpis(result?.kpis || {});
                    const dl = result?.driverPerformance || [];
                    const ol = result?.deliveryOrders || [];
                    setDriverList(dl);
                    setOrdersList(ol);
                    const defTotal = activeTab === 'drivers' ? dl.length : ol.length;
                    setTotalRecords(result?.totalRecords !== undefined ? result.totalRecords : defTotal);
                    setTotalPages(result?.totalPages !== undefined ? result.totalPages : Math.ceil((result?.totalRecords || defTotal) / pageSize) || 1);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, activeTab]);

    const formatAmount = (amount) => formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="inherit" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="inherit" /> : <ArrowDownward fontSize="inherit" />;
    };

    return (
        <div className="driverperformance-report-content">
            {/* KPI Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalDeliveries}</span>
                        <span className="kpi-value">{kpis.totalDeliveryOrders}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TwoWheelerIcon />
                    </div>
                </div>
                <div className="kpi-card success">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.deliveredTrips}</span>
                        <span className="kpi-value">{kpis.totalDelivered}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleIcon />
                    </div>
                </div>
                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.fleetAvgTransit}</span>
                        <span className="kpi-value">{kpis.fleetAvgTransitMinutes} {translations.mins}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccessTimeIcon />
                    </div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.completionOnTime}</span>
                        <span className="kpi-value">{kpis.overallCompletionRate}% / {kpis.overallOnTimeRate}%</span>
                    </div>
                    <div className="kpi-icon-box">
                        <SpeedIcon />
                    </div>
                </div>
            </div>

            {/* View Tab Switcher */}
            <div className="driver-tabs-wrapper">
                <button
                    type="button"
                    className={`driver-tab-btn ${activeTab === 'drivers' ? 'active' : ''}`}
                    onClick={() => { setActiveTab('drivers'); setCurrentPage(1); setSortColumn('deliveredCount'); setSortDirection('desc'); }}
                >
                    <AssignmentIcon fontSize="small" />
                    {translations.driverfleetsummary}
                </button>
                <button
                    type="button"
                    className={`driver-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
                    onClick={() => { setActiveTab('orders'); setCurrentPage(1); setSortColumn('rawDate'); setSortDirection('desc'); }}
                >
                    <TwoWheelerIcon fontSize="small" />
                    {translations.deliverytripslog}
                </button>
            </div>

            {/* Tables */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={activeTab === 'drivers' ? 9 : 8} rows={8} />
                ) : activeTab === 'drivers' ? (
                    <table className="driverperformancetable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('driverName')}>
                                    {translations.drivername} {renderSortIcon('driverName')}
                                </th>
                                <th onClick={() => sortData('totalAssigned')}>
                                    {translations.assigned} {renderSortIcon('totalAssigned')}
                                </th>
                                <th onClick={() => sortData('deliveredCount')}>
                                    {translations.delivered} {renderSortIcon('deliveredCount')}
                                </th>
                                <th>{translations.cancelled}</th>
                                <th>{translations.pending}</th>
                                <th onClick={() => sortData('completionRate')}>
                                    {translations.completionrate} {renderSortIcon('completionRate')}
                                </th>
                                <th onClick={() => sortData('onTimeRate')}>
                                    {translations.ontimerate} {renderSortIcon('onTimeRate')}
                                </th>
                                <th onClick={() => sortData('avgTransitMinutes')}>
                                    {translations.avgtransit} {renderSortIcon('avgTransitMinutes')}
                                </th>
                                <th onClick={() => sortData('totalRevenue')}>
                                    {translations.revenuedelivered} {renderSortIcon('totalRevenue')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {driverList.length === 0 ? (
                                <tr><td colSpan={9} className="text-center">{translations.nodriverfound}</td></tr>
                            ) : (
                                driverList.map((d, idx) => (
                                    <tr key={idx}>
                                        <td className="font-semibold">{d.driverName}</td>
                                        <td>{d.totalAssigned}</td>
                                        <td className="text-success font-semibold">{d.deliveredCount}</td>
                                        <td className="text-danger">{d.cancelledCount}</td>
                                        <td>{d.pendingCount}</td>
                                        <td>
                                            <span className={`rate-pill ${d.completionRate >= 80 ? 'high' : d.completionRate >= 50 ? 'mid' : 'low'}`}>
                                                {d.completionRate}%
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`rate-pill ${d.onTimeRate >= 85 ? 'high' : d.onTimeRate >= 60 ? 'mid' : 'low'}`}>
                                                {d.onTimeRate}%
                                            </span>
                                        </td>
                                        <td>{d.avgTransitMinutes > 0 ? `${d.avgTransitMinutes} ${translations.mins}` : '—'}</td>
                                        <td className="font-semibold">{formatAmount(d.totalRevenue)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                ) : (
                    <table className="driverperformancetable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('orderno')}>
                                    {translations.orderno} {renderSortIcon('orderno')}
                                </th>
                                <th onClick={() => sortData('driverName')}>
                                    {translations.driver} {renderSortIcon('driverName')}
                                </th>
                                <th onClick={() => sortData('customername')}>
                                    {translations.customer} {renderSortIcon('customername')}
                                </th>
                                <th>{translations.deliveryaddress}</th>
                                <th onClick={() => sortData('rawDate')}>
                                    {translations.orderdate} {renderSortIcon('rawDate')}
                                </th>
                                <th onClick={() => sortData('transitMinutes')}>
                                    {translations.transitduration} {renderSortIcon('transitMinutes')}
                                </th>
                                <th>{translations.status}</th>
                                <th onClick={() => sortData('totalprice')}>
                                    {translations.cancellationamount || translations.amount} {renderSortIcon('totalprice')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {ordersList.length === 0 ? (
                                <tr><td colSpan={8} className="text-center">{translations.nodeliverytripsfound}</td></tr>
                            ) : (
                                ordersList.map((o) => (
                                    <tr key={o._id}>
                                        <td className="font-semibold">#{o.orderno}</td>
                                        <td>{o.driverName}</td>
                                        <td>{o.customername}</td>
                                        <td>{o.address}</td>
                                        <td>{o.orderDate}</td>
                                        <td><span className="font-semibold text-primary">{o.transitMinutes}</span></td>
                                        <td><span className={`rate-pill ${o.orderstatus === 'Completed' ? 'high' : 'low'}`}>{o.orderstatus}</span></td>
                                        <td className="font-semibold">{formatAmount(o.totalprice)}</td>
                                    </tr>
                                ))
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
                onPageSizeChange={(newSize) => { setPageSize(newSize); setCurrentPage(1); }}
                totalRecords={totalRecords}
            />

            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        </div>
    );
};

export default GetDriverPerformanceReport;
