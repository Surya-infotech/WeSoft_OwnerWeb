import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import UnfoldMore from '@mui/icons-material/UnfoldMore';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import TableBarIcon from '@mui/icons-material/TableBar';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import LoopIcon from '@mui/icons-material/Loop';
import ViewListIcon from '@mui/icons-material/ViewList';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import GroupsIcon from '@mui/icons-material/Groups';
import SpeedIcon from '@mui/icons-material/Speed';
import TimerIcon from '@mui/icons-material/Timer';
import WbSunnyIcon from '@mui/icons-material/WbSunny';
import NightsStayIcon from '@mui/icons-material/NightsStay';
import Tooltip from '@mui/material/Tooltip';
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
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import '../../../Scss/Report/TableUtilizationReport/gettableutilizationreport.scss';

const GetTableUtilizationreport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    // Data State
    const [rows, setRows] = useState([]);
    const [areaSummary, setAreaSummary] = useState([]);
    const [partySizeAnalytics, setPartySizeAnalytics] = useState([]);
    const [peakOccupancyHeatmap, setPeakOccupancyHeatmap] = useState(null);
    const [turnTimeEfficiency, setTurnTimeEfficiency] = useState(null);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [grandDineInRevenue, setGrandDineInRevenue] = useState(0);
    const [totalDineInOrders, setTotalDineInOrders] = useState(0);
    const [activeTablesCount, setActiveTablesCount] = useState(0);
    const [totalTablesCount, setTotalTablesCount] = useState(0);
    const [kpis, setKpis] = useState({
        overallAvgDwellTime: 0,
        overallAvgTurnoverRate: 0,
        busiestDay: '—',    
        busiestHour: '—',
        lunchAvgDwellTime: 0,
        dinnerAvgDwellTime: 0,
        peakOccupancyRate: 0,
    });

    // View Navigation & Filters
    const debouncedSearch = useDebounce(searchValue, 300);
    const [activeTab, setActiveTab] = useState('tables'); // 'tables' | 'heatmap' | 'partysize' | 'areas'
    const [efficiencyFilter, setEfficiencyFilter] = useState('all'); // 'all' | 'fast' | 'optimal' | 'extended'
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalRevenue');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, efficiencyFilter, debouncedSearch]);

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
                let url = `${adminPanelBackendPath}/Owner/Report/GetTableUtilizationReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (efficiencyFilter && efficiencyFilter !== 'all') params.append('efficiencyFilter', efficiencyFilter);
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setGrandDineInRevenue(result?.grandDineInRevenue || 0);
                    setTotalDineInOrders(result?.totalDineInOrders || 0);
                    setActiveTablesCount(result?.activeTablesCount || 0);
                    setTotalTablesCount(result?.totalConfiguredTables || 0);
                    setAreaSummary(result?.areaSummary || []);
                    setPartySizeAnalytics(result?.partySizeAnalytics || []);
                    setPeakOccupancyHeatmap(result?.peakOccupancyHeatmap || null);
                    setTurnTimeEfficiency(result?.turnTimeEfficiency || null);

                    setKpis({
                        overallAvgDwellTime: result?.kpis?.overallAvgDwellTime ?? 0,
                        overallAvgTurnoverRate: result?.kpis?.overallAvgTurnoverRate ?? 0,
                        busiestDay: result?.kpis?.busiestDay || '—',
                        busiestHour: result?.kpis?.busiestHour || '—',
                        lunchAvgDwellTime: result?.kpis?.lunchAvgDwellTime ?? 0,
                        dinnerAvgDwellTime: result?.kpis?.dinnerAvgDwellTime ?? 0,
                        peakOccupancyRate: result?.kpis?.peakOccupancyRate ?? 0,
                    });

                    const summary = (result?.tableUtilizationSummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setRows(summary);
                    setTotalRecords(result?.totalRecords !== undefined ? result.totalRecords : summary.length);
                    setTotalPages(result?.totalPages !== undefined ? result.totalPages : Math.ceil((result?.totalRecords || summary.length) / pageSize) || 1);
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result?.message] || translations.servererror);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, efficiencyFilter]);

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

    // Active floor utilization percentage
    const floorOccupancyPct = totalTablesCount > 0 ? Math.round((activeTablesCount / totalTablesCount) * 100) : 0;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* Dynamic Analytics Top KPI Header Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.dineinrevenue}</span>
                        <span className="kpi-value">{formatAmount(grandDineInRevenue)}</span>
                        <span className="kpi-sub-text">{totalDineInOrders} {translations.orders}</span>
                    </div>
                    <div className="kpi-icon-box"><AttachMoneyIcon /></div>
                </div>

                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.avgdwelltime}</span>
                        <span className="kpi-value">{kpis.overallAvgDwellTime ?? 0} {translations.mins}</span>
                        <span className="kpi-sub-text">
                            <WbSunnyIcon style={{ fontSize: '0.85rem', verticalAlign: 'middle', marginRight: 2 }} />
                            {kpis.lunchAvgDwellTime}m / 
                            <NightsStayIcon style={{ fontSize: '0.85rem', verticalAlign: 'middle', margin: '0 2px' }} />
                            {kpis.dinnerAvgDwellTime}m
                        </span>
                    </div>
                    <div className="kpi-icon-box"><AccessTimeIcon /></div>
                </div>

                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.turnoverrate}</span>
                        <span className="kpi-value">{kpis.overallAvgTurnoverRate ?? 0} {translations.turnsperday}</span>
                        <span className="kpi-sub-text">{translations.dailyseatingvelocity}</span>
                    </div>
                    <div className="kpi-icon-box"><LoopIcon /></div>
                </div>

                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.busiesthour}</span>
                        <span className="kpi-value">{kpis.busiestHour}</span>
                        <span className="kpi-sub-text">{translations.busiestday}: {kpis.busiestDay}</span>
                    </div>
                    <div className="kpi-icon-box"><TrendingUpIcon /></div>
                </div>

                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.activefloorutilization}</span>
                        <span className="kpi-value">{activeTablesCount} / {totalTablesCount}</span>
                        <span className="kpi-sub-text">{floorOccupancyPct}% {translations.tableoccupancy}</span>
                    </div>
                    <div className="kpi-icon-box"><TableBarIcon /></div>
                </div>
            </div>

            {/* Navigation View Switcher Tabs */}
            <div className="turn-time-view-tabs">
                <button
                    type="button"
                    className={`analytics-tab-btn ${activeTab === 'tables' ? 'active' : ''}`}
                    onClick={() => setActiveTab('tables')}
                >
                    <ViewListIcon fontSize="small" />
                    <span>{translations.tableturndetails}</span>
                    <span className="tab-badge">{rows.length}</span>
                </button>

                <button
                    type="button"
                    className={`analytics-tab-btn ${activeTab === 'heatmap' ? 'active' : ''}`}
                    onClick={() => setActiveTab('heatmap')}
                >
                    <LocalFireDepartmentIcon fontSize="small" />
                    <span>{translations.occupancyheatmap}</span>
                </button>

                <button
                    type="button"
                    className={`analytics-tab-btn ${activeTab === 'partysize' ? 'active' : ''}`}
                    onClick={() => setActiveTab('partysize')}
                >
                    <GroupsIcon fontSize="small" />
                    <span>{translations.partysizeanalytics}</span>
                </button>

                <button
                    type="button"
                    className={`analytics-tab-btn ${activeTab === 'areas' ? 'active' : ''}`}
                    onClick={() => setActiveTab('areas')}
                >
                    <TableBarIcon fontSize="small" />
                    <span>{translations.diningzones}</span>
                    <span className="tab-badge">{areaSummary.length}</span>
                </button>
            </div>

            {loading ? (
                <TableSkeleton columns={9} rows={8} />
            ) : (
                <>
                    {/* VIEW 1: TABLE TURN & EFFICIENCY LIST */}
                    {activeTab === 'tables' && (
                        <>
                            {/* Quick Speed/Efficiency Filters */}
                            <div className="efficiency-filter-bar">
                                <button
                                    type="button"
                                    className={`filter-chip ${efficiencyFilter === 'all' ? 'active' : ''}`}
                                    onClick={() => setEfficiencyFilter('all')}
                                >
                                    {translations.alltables} ({rows.length})
                                </button>
                                <button
                                    type="button"
                                    className={`filter-chip fast ${efficiencyFilter === 'fast' ? 'active' : ''}`}
                                    onClick={() => setEfficiencyFilter('fast')}
                                >
                                    <SpeedIcon fontSize="small" />
                                    {translations.fastturn} ({turnTimeEfficiency?.fastTurnCount ?? 0})
                                </button>
                                <button
                                    type="button"
                                    className={`filter-chip optimal ${efficiencyFilter === 'optimal' ? 'active' : ''}`}
                                    onClick={() => setEfficiencyFilter('optimal')}
                                >
                                    <TimerIcon fontSize="small" />
                                    {translations.optimalturn} ({turnTimeEfficiency?.standardCount ?? 0})
                                </button>
                                <button
                                    type="button"
                                    className={`filter-chip extended ${efficiencyFilter === 'extended' ? 'active' : ''}`}
                                    onClick={() => setEfficiencyFilter('extended')}
                                >
                                    <AccessTimeIcon fontSize="small" />
                                    {translations.extendeddwell} ({turnTimeEfficiency?.extendedCount ?? 0})
                                </button>
                            </div>

                            <div className="tablediv">
                                <div className="table-responsive">
                                    <table className="tableutilizationtable">
                                        <thead>
                                            <tr>
                                                <th onClick={() => sortData('tableno')}>
                                                    {translations.tableno} {renderSortIcon('tableno')}
                                                </th>
                                                <th onClick={() => sortData('areaname')}>
                                                    {translations.Area} {renderSortIcon('areaname')}
                                                </th>
                                                <th onClick={() => sortData('capacity')}>
                                                    {translations.capacity} {renderSortIcon('capacity')}
                                                </th>
                                                <th onClick={() => sortData('totalOrders')}>
                                                    {translations.totalorders} {renderSortIcon('totalOrders')}
                                                </th>
                                                <th onClick={() => sortData('totalRevenue')}>
                                                    {translations.totalrevenue} {renderSortIcon('totalRevenue')}
                                                </th>
                                                <th onClick={() => sortData('averageOrderValue')}>
                                                    {translations.avgordervalue} {renderSortIcon('averageOrderValue')}
                                                </th>
                                                <th onClick={() => sortData('avgDwellTimeMinutes')}>
                                                    {translations.avgdwelltime} {renderSortIcon('avgDwellTimeMinutes')}
                                                </th>
                                                <th onClick={() => sortData('turnsPerDay')}>
                                                    {translations.turnoverturnsday} {renderSortIcon('turnsPerDay')}
                                                </th>
                                                <th onClick={() => sortData('percentage')}>
                                                    {translations.revcontribution} {renderSortIcon('percentage')}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.length > 0 ? (
                                                rows.map((row, idx) => (
                                                    <tr key={`${row.areaid}_${row.tableno}_${idx}`}>
                                                        <td className="font-semibold">
                                                            <div className="table-cell-with-badge">
                                                                <span>{row.tableno}</span>
                                                                {row.efficiencyStatus === 'fast' && (
                                                                    <span className="speed-pill fast" title="Fast turnover rate">
                                                                        ⚡ {translations.fastturnbadge}
                                                                    </span>
                                                                )}
                                                                {row.efficiencyStatus === 'extended' && (
                                                                    <span className="speed-pill extended" title="Extended seating time">
                                                                        ⏳ {translations.extendedbadge}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td>{row.areaname}</td>
                                                        <td>{row.capacity || 4} {translations.guests}</td>
                                                        <td>
                                                            <span className="orders-count-badge">{row.totalOrders}</span>
                                                        </td>
                                                        <td className="font-semibold text-primary">{formatAmount(row.totalRevenue)}</td>
                                                        <td>{formatAmount(row.averageOrderValue)}</td>
                                                        <td>
                                                            <span className={`dwell-time-chip ${row.efficiencyStatus}`}>
                                                                {row.avgDwellTimeMinutes > 0 ? `${row.avgDwellTimeMinutes} ${translations.mins}` : '—'}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="turns-per-day-text">
                                                                {row.turnsPerDay} {translations.turnsperday}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="badge-rate">{row.percentage}%</span>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="9" className="text-center">{translations.norecordsfound}</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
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

                    {/* VIEW 2: PEAK OCCUPANCY HEATMAP */}
                    {activeTab === 'heatmap' && (
                        <div className="heatmap-section-wrapper">
                            {/* Operational Rush Insights */}
                            <div className="heatmap-insights-bar">
                                <div className="insight-pill">
                                    <span className="insight-label">🌟 {translations.busiestday}:</span>
                                    <span className="insight-val">{peakOccupancyHeatmap?.busiestDay || kpis.busiestDay}</span>
                                </div>
                                <div className="insight-pill">
                                    <span className="insight-label">⏰ {translations.busiesthour}:</span>
                                    <span className="insight-val">{peakOccupancyHeatmap?.busiestHour || kpis.busiestHour}</span>
                                </div>
                                <div className="insight-pill">
                                    <span className="insight-label">☀️ {translations.lunchturntime}:</span>
                                    <span className="insight-val">{kpis.lunchAvgDwellTime} {translations.mins}</span>
                                </div>
                                <div className="insight-pill">
                                    <span className="insight-label">🌙 {translations.dinnerturntime}:</span>
                                    <span className="insight-val">{kpis.dinnerAvgDwellTime} {translations.mins}</span>
                                </div>
                                <div className="insight-pill">
                                    <span className="insight-label">🔥 {translations.peakoccupancy}:</span>
                                    <span className="insight-val">{kpis.peakOccupancyRate}%</span>
                                </div>
                            </div>

                            {/* 7-Day x 16-Hour Interactive Matrix */}
                            <div className="occupancy-heatmap-container">
                                <div className="heatmap-scroll-area">
                                    <table className="heatmap-grid-table">
                                        <thead>
                                            <tr>
                                                <th className="day-corner-header">{translations.day}</th>
                                                {(peakOccupancyHeatmap?.timeSlots || []).map((slot, i) => (
                                                    <th key={i} className="time-slot-header">{slot}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(peakOccupancyHeatmap?.days || []).map((dayObj) => (
                                                <tr key={dayObj.dayIndex}>
                                                    <td className="day-name-cell">
                                                        <span className="full-day">{dayObj.dayName}</span>
                                                        <span className="short-day">{dayObj.dayShort}</span>
                                                    </td>
                                                    {(dayObj.hours || []).map((cell, idx) => {
                                                        const tooltipContent = (
                                                            <div className="heatmap-tooltip">
                                                                <div className="tooltip-title">{dayObj.dayName} @ {cell.hourLabel}</div>
                                                                <div className="tooltip-row">
                                                                    <span>{translations.occupancyrate}:</span>
                                                                    <strong>{cell.occupancyRate}% ({cell.occupiedTables} {translations.tables})</strong>
                                                                </div>
                                                                <div className="tooltip-row">
                                                                    <span>{translations.totalorders}:</span>
                                                                    <strong>{cell.orderCount}</strong>
                                                                </div>
                                                                <div className="tooltip-row">
                                                                    <span>{translations.avgdwelltime}:</span>
                                                                    <strong>{cell.avgDwellTime > 0 ? `${cell.avgDwellTime} ${translations.mins}` : '—'}</strong>
                                                                </div>
                                                                <div className="tooltip-row">
                                                                    <span>{translations.revenue}:</span>
                                                                    <strong>{formatAmount(cell.revenue)}</strong>
                                                                </div>
                                                            </div>
                                                        );

                                                        return (
                                                            <td key={idx} className="heatmap-cell-td">
                                                                <Tooltip title={tooltipContent} arrow enterTouchDelay={0}>
                                                                    <div className={`heatmap-cell intensity-${cell.intensity}`}>
                                                                        {cell.orderCount > 0 ? (
                                                                            <span className="cell-num">{cell.orderCount}</span>
                                                                        ) : (
                                                                            <span className="cell-empty">·</span>
                                                                        )}
                                                                    </div>
                                                                </Tooltip>
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Heatmap Legend Bar */}
                                <div className="heatmap-legend">
                                    <span className="legend-label">{translations.occupancyrate}:</span>
                                    <div className="legend-items">
                                        <div className="legend-item"><span className="legend-box intensity-none"></span> {translations.offpeak}</div>
                                        <div className="legend-item"><span className="legend-box intensity-low"></span> {translations.low}</div>
                                        <div className="legend-item"><span className="legend-box intensity-moderate"></span> {translations.moderate}</div>
                                        <div className="legend-item"><span className="legend-box intensity-busy"></span> {translations.busy}</div>
                                        <div className="legend-item"><span className="legend-box intensity-peak"></span> {translations.peakrush}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* VIEW 3: PARTY SIZE SEATING DURATION */}
                    {activeTab === 'partysize' && (
                        <div className="party-size-section">
                            <div className="section-desc-banner">
                                <GroupsIcon className="banner-icon" />
                                <div>
                                    <h5>{translations.partysizeanalytics}</h5>
                                    <p>{translations.partysizedesc}</p>
                                </div>
                            </div>

                            <div className="party-size-grid">
                                {partySizeAnalytics.map((party) => {
                                    // Relative progress against a 90-minute baseline
                                    const progressPct = Math.min(100, Math.round((party.avgDwellTimeMinutes / 100) * 100));

                                    return (
                                        <div key={party.key} className="party-card">
                                            <div className="party-card-header">
                                                <div className="party-tier-info text-start">
                                                    <h6 className="party-tier-label text-start">{party.label}</h6>
                                                    <span className="party-tier-sub text-start">{party.sublabel}</span>
                                                </div>
                                                <span className="party-capacity-badge">
                                                    {party.tablesCount} {translations.tables}
                                                </span>
                                            </div>

                                            <div className="party-dwell-highlight">
                                                <div className="dwell-main">
                                                    <span className="dwell-num">{party.avgDwellTimeMinutes}</span>
                                                    <span className="dwell-unit">{translations.mins}</span>
                                                </div>
                                                <span className="dwell-caption">{translations.seatingduration}</span>
                                            </div>

                                            <div className="party-progress-wrapper">
                                                <div className="progress-bar-track">
                                                    <div className="progress-bar-fill" style={{ width: `${progressPct}%` }}></div>
                                                </div>
                                                <div className="progress-labels">
                                                    <span>⚡ {translations.fastduration}</span>
                                                    <span>⏳ {translations.leisurelyduration}</span>
                                                </div>
                                            </div>

                                            <div className="party-metrics-grid">
                                                <div className="party-metric">
                                                    <span className="metric-label">{translations.turnoverrate}</span>
                                                    <strong className="metric-val">{party.turnsPerDay} {translations.turnsperday}</strong>
                                                </div>
                                                <div className="party-metric">
                                                    <span className="metric-label">{translations.avgordervalue}</span>
                                                    <strong className="metric-val text-primary">{formatAmount(party.averageOrderValue)}</strong>
                                                </div>
                                                <div className="party-metric">
                                                    <span className="metric-label">{translations.totalorders}</span>
                                                    <strong className="metric-val">{party.totalOrders}</strong>
                                                </div>
                                                <div className="party-metric">
                                                    <span className="metric-label">{translations.revcontribution}</span>
                                                    <strong className="metric-val">{party.revenuePercentage}%</strong>
                                                </div>
                                            </div>

                                            <div className="party-card-footer">
                                                <span>{translations.totalrevenue}:</span>
                                                <strong>{formatAmount(party.totalRevenue)}</strong>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* VIEW 4: DINING ZONES & AREAS */}
                    {activeTab === 'areas' && (
                        <div className="dining-areas-section">
                            <div className="dining-areas-grid">
                                {areaSummary.map((area, idx) => (
                                    <div key={idx} className="dining-area-card">
                                        <div className="area-card-header">
                                            <div className="area-info text-start">
                                                <h6 className="area-title text-start">{area.areaname}</h6>
                                                <span className="area-tables-count text-start">{area.totalTables} {translations.configuredtables}</span>
                                            </div>
                                            <span className="area-rev-badge">{area.percentage}% {translations.revenue}</span>
                                        </div>

                                        <div className="area-metrics-row">
                                            <div className="area-metric-item">
                                                <span className="label">{translations.totalrevenue}</span>
                                                <span className="value text-primary font-semibold">{formatAmount(area.totalRevenue)}</span>
                                            </div>
                                            <div className="area-metric-item">
                                                <span className="label">{translations.totalorders}</span>
                                                <span className="value font-semibold">{area.totalOrders}</span>
                                            </div>
                                            <div className="area-metric-item">
                                                <span className="label">{translations.avgdwelltime}</span>
                                                <span className="value font-semibold">
                                                    {area.avgDwellTimeMinutes > 0 ? `${area.avgDwellTimeMinutes} mins` : '—'}
                                                </span>
                                            </div>
                                            <div className="area-metric-item">
                                                <span className="label">{translations.turnoverturnsday}</span>
                                                <span className="value font-semibold text-blue">{area.turnsPerDay}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </>
            )}
        </>
    );
};

export default GetTableUtilizationreport;