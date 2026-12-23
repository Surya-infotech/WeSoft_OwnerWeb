import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PeopleIcon from '@mui/icons-material/People';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import TableBarIcon from '@mui/icons-material/TableBar';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import ReservationDepositsSummaryBlock from './ReservationDepositsSummaryBlock';
import '../../../Scss/Report/ReservationAnalyticsReport/reservationanalyticsreport.scss';

const GetReservationAnalyticsReport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [rows, setRows] = useState([]);
    const [kpis, setKpis] = useState({
        totalReservations: 0,
        fulfilledCount: 0,
        noShowCount: 0,
        cancelledCount: 0,
        pendingOrConfirmedCount: 0,
        fulfillmentRate: 0,
        noShowRate: 0,
        cancellationRate: 0,
        totalGuests: 0,
        avgPartySize: 0,
    });
    const [areaBreakdown, setAreaBreakdown] = useState([]);
    const [mealBreakdown, setMealBreakdown] = useState([]);
    const [depositSummary, setDepositSummary] = useState(null);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };

    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('reservationdate');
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
                    totalReservations: 0,
                    fulfilledCount: 0,
                    noShowCount: 0,
                    cancelledCount: 0,
                    pendingOrConfirmedCount: 0,
                    fulfillmentRate: 0,
                    noShowRate: 0,
                    cancellationRate: 0,
                    totalGuests: 0,
                    avgPartySize: 0,
                });
                setAreaBreakdown([]);
                setMealBreakdown([]);
                setDepositSummary(null);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetReservationAnalyticsReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
                    setKpis(result?.kpis || {});
                    const resList = result?.reservations || [];
                    setRows(resList);
                    setAreaBreakdown(result?.areaBreakdown || []);
                    setMealBreakdown(result?.mealPeriodBreakdown || []);
                    setDepositSummary(result?.depositSummary || null);
                    setCurrencyDetails(result?.currencyDetails || {});
                    setTotalRecords(result?.totalRecords !== undefined ? result.totalRecords : resList.length);
                    setTotalPages(result?.totalPages !== undefined ? result.totalPages : Math.ceil((result?.totalRecords || resList.length) / pageSize) || 1);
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
        <div className="reservationanalytics-report-content">
            {/* KPI Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalreservations}</span>
                        <span className="kpi-value">{kpis.totalReservations ?? 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <EventAvailableIcon />
                    </div>
                </div>
                <div className="kpi-card success">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.fulfillmentrate}</span>
                        <span className="kpi-value">{kpis.fulfillmentRate ?? 0}% <small className="kpi-value-small">({kpis.fulfilledCount ?? 0})</small></span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleIcon />
                    </div>
                </div>
                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.noshowrate}</span>
                        <span className="kpi-value">{kpis.noShowRate ?? 0}% <small className="kpi-value-small">({kpis.noShowCount ?? 0})</small></span>
                    </div>
                    <div className="kpi-icon-box">
                        <EventBusyIcon />
                    </div>
                </div>
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalguests}</span>
                        <span className="kpi-value">{kpis.totalGuests ?? 0} <small className="kpi-value-small">({kpis.avgPartySize ?? 0}/{translations.party})</small></span>
                    </div>
                    <div className="kpi-icon-box">
                        <PeopleIcon />
                    </div>
                </div>
            </div>

            {/* Breakdown Widgets */}
            <div className="reservation-breakdowns-grid">
                <div className="breakdown-card">
                    <h4><AccessTimeIcon fontSize="small" /> {translations.bookingsbymealperiod}</h4>
                    <div className="breakdown-list">
                        {mealBreakdown.length === 0 && <span className="text-muted">{translations.nobookingsrecorded}</span>}
                        {mealBreakdown.map((m, idx) => (
                            <div key={idx} className="breakdown-item">
                                <span className="item-label">{m.period}</span>
                                <div className="item-meta">
                                    <span className="item-count">{m.count}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="breakdown-card">
                    <h4><TableBarIcon fontSize="small" /> {translations.areafulfillment}</h4>
                    <div className="breakdown-list">
                        {areaBreakdown.length === 0 && <span className="text-muted">{translations.noreservationsrecorded}</span>}
                        {areaBreakdown.slice(0, 4).map((a, idx) => (
                            <div key={idx} className="breakdown-item">
                                <span className="item-label">{a.areaName}</span>
                                <div className="item-meta">
                                    <span className="item-count">{a.total} {translations.resv}</span>
                                    <span className="item-pct">{a.fulfillmentRate}% {translations.fulfilled}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Reservation Deposits & Refunds Summary Block */}
            <ReservationDepositsSummaryBlock
                summary={depositSummary}
                currencyDetails={currencyDetails}
                translations={translations}
            />

            {/* Reservations Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
                ) : (
                    <table className="reservationtable">
                    <thead>
                        <tr>
                            <th onClick={() => sortData('reservationid')}>
                                {translations.resvno} {renderSortIcon('reservationid')}
                            </th>
                            <th onClick={() => sortData('customername')}>
                                {translations.guestname} {renderSortIcon('customername')}
                            </th>
                            <th>{translations.phone}</th>
                            <th onClick={() => sortData('areaname')}>
                                {translations.areatable} {renderSortIcon('areaname')}
                            </th>
                            <th onClick={() => sortData('reservationdate')}>
                                {translations.datetime} {renderSortIcon('reservationdate')}
                            </th>
                            <th onClick={() => sortData('guest')}>
                                {translations.partysize} {renderSortIcon('guest')}
                            </th>
                            <th>{translations.status}</th>
                            <th>{translations.notesreason}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.length === 0 ? (
                            <tr><td colSpan={8} className="text-center">{translations.noreservationsfound}</td></tr>
                        ) : (
                            rows.map((r) => {
                                const statusKey = (r.status || 'pending').toLowerCase().trim().replace(/\s+/g, '-');
                                return (
                                    <tr key={r._id}>
                                        <td className="font-semibold">#{r.reservationid}</td>
                                        <td>{r.customername}</td>
                                        <td>{r.phone}</td>
                                        <td>{r.areaname} ({r.tableno})</td>
                                        <td>{r.reservationdate} {r.reservationtime}</td>
                                        <td className="font-semibold">{r.guest} {translations.guests}</td>
                                        <td>
                                            <span className={`status-badge ${statusKey}`}>
                                                {r.status}
                                            </span>
                                        </td>
                                        <td>
                                            {r.cancelreason ? (
                                                <span className="text-danger">{r.cancelreason}</span>
                                            ) : (
                                                r.specialnotes || '—'
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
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

export default GetReservationAnalyticsReport;