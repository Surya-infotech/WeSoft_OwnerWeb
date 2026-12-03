import {
    ArrowDownward,
    ArrowUpward,
    CheckCircleOutline as CheckCircleOutlineIcon,
    HourglassEmpty as HourglassEmptyIcon,
    Restaurant as RestaurantIcon,
    Timer as TimerIcon,
    UnfoldMore,
    Close as CloseIcon,
    Person as PersonIcon,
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
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/KitchenSpeedReport/getkitchenspeedreport.scss';

const GetKitchenSpeedreport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [kpis, setKpis] = useState({
        totalKots: 0,
        avgPrepTime: 0,
        onTimeCount: 0,
        delayedCount: 0,
        onTimePercentage: 0,
    });
    const [rows, setRows] = useState([]);
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [selectedKot, setSelectedKot] = useState(null); // for drilldown modal

    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('rawDate');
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
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetKitchenSpeedReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
                    setKpis(result?.kpis || {
                        totalKots: 0,
                        avgPrepTime: 0,
                        onTimeCount: 0,
                        delayedCount: 0,
                        onTimePercentage: 0,
                    });
                    const kots = Array.isArray(result?.kotList) ? result.kotList : [];
                    setRows(kots);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : kots.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || kots.length) / pageSize) || 1);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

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
            {/* KPI Cards */}
            <div className="speed-kpi-grid">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalkots}</span>
                        <span className="kpi-value">{kpis.totalKots}</span>
                    </div>
                    <div className="kpi-icon-box"><RestaurantIcon /></div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.avgpreptime}</span>
                        <span className="kpi-value">{kpis.avgPrepTime} {translations.minutes}</span>
                    </div>
                    <div className="kpi-icon-box"><TimerIcon /></div>
                </div>

                <div className="kpi-card success">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.ontimerate}</span>
                        <span className="kpi-value">{kpis.onTimePercentage}%</span>
                    </div>
                    <div className="kpi-icon-box"><CheckCircleOutlineIcon /></div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.delayedkots}</span>
                        <span className="kpi-value">{kpis.delayedCount}</span>
                    </div>
                    <div className="kpi-icon-box"><HourglassEmptyIcon /></div>
                </div>
            </div>

            {/* KOT List Table with Drilldown trigger */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
                ) : (
                    <table className="kitchenspeedtable">
                    <thead>
                        <tr>
                            <th onClick={() => sortData('kotNo')}>
                                {translations.kotno} {renderSortIcon('kotNo')}
                            </th>
                            <th onClick={() => sortData('orderNo')}>
                                {translations.orderno} {renderSortIcon('orderNo')}
                            </th>
                            <th onClick={() => sortData('orderType')}>
                                {translations.ordertype} {renderSortIcon('orderType')}
                            </th>
                            <th onClick={() => sortData('itemsCount')}>
                                {translations.items} {renderSortIcon('itemsCount')}
                            </th>
                            <th onClick={() => sortData('rawDate')}>
                                {translations.generatedat} {renderSortIcon('rawDate')}
                            </th>
                            <th onClick={() => sortData('completedAt')}>
                                {translations.completedat} {renderSortIcon('completedAt')}
                            </th>
                            <th onClick={() => sortData('durationMinutes')}>
                                {translations.duration} {renderSortIcon('durationMinutes')}
                            </th>
                            <th onClick={() => sortData('kotStatus')}>
                                {translations.status} {renderSortIcon('kotStatus')}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="text-center">{translations.norecordsfound}</td>
                            </tr>
                        ) : (
                            rows.map((row, idx) => (
                                <tr key={idx} onClick={() => setSelectedKot(row)} title={translations.clicktoviewkotitemsdrilldown}>
                                    <td className="font-semibold text-primary">#{row.kotNo}</td>
                                    <td>#{row.orderNo}</td>
                                    <td>{row.orderType}</td>
                                    <td>{row.itemsCount} {translations.items}</td>
                                    <td>{row.generatedAt}</td>
                                    <td>{row.completedAt}</td>
                                    <td className="font-semibold">
                                        <span className={`speed-text ${row.isDelayed ? 'delayed' : 'ontime'}`}>
                                            {row.durationMinutes} {translations.minutes}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={`speed-badge ${row.isDelayed ? 'delayed' : 'ontime'}`}>
                                            {row.isDelayed ? translations.delayed : translations.ontime}
                                        </span>
                                    </td>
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

            {/* KOT Items Drilldown Modal */}
            {selectedKot && (
                <div className="kot-drilldown-overlay" onClick={() => setSelectedKot(null)}>
                    <div className="kot-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>{translations.kotno} #{selectedKot.kotNo} {translations.drilldown} ({translations.orderno} #{selectedKot.orderNo})</h3>
                            <button className="close-btn" onClick={() => setSelectedKot(null)}><CloseIcon /></button>
                        </div>
                        <div className="modal-meta-row">
                            <span>{translations.type}: <strong>{selectedKot.orderType}</strong></span>
                            <span>{translations.preptime}: <strong className={`speed-text ${selectedKot.isDelayed ? 'delayed' : 'ontime'}`}>{selectedKot.durationMinutes} {translations.mins}</strong></span>
                            <span>{translations.generated}: <strong>{selectedKot.generatedAt}</strong></span>
                        </div>
                        <div className="modal-body">
                            <h4 className="drilldown-section-title">{translations.itemsinthisticket}:</h4>
                            <div className="items-list">
                                {(!selectedKot.items || selectedKot.items.length === 0) ? (
                                    <div className="drilldown-empty-msg">{translations.noitemdetailsavailable}</div>
                                ) : (
                                    selectedKot.items.map((it, idx) => (
                                        <div key={idx} className="drilldown-item">
                                            <div className="item-info">
                                                <div className="item-name-qty">
                                                    {it.qty}x {it.itemname}
                                                </div>
                                                <div className="item-chef">
                                                    <PersonIcon fontSize="inherit" /> {translations.chef}: <strong>{it.chef || translations.kitchenline}</strong>
                                                </div>
                                                {it.specialInstructions && (
                                                    <div className="item-notes">{translations.note}: &ldquo;{it.specialInstructions}&rdquo;</div>
                                                )}
                                            </div>
                                            <span className="item-status-tag">{it.itemStatus || translations.completed}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn-close-modal" onClick={() => setSelectedKot(null)}>{translations.close}</button>
                        </div>
                    </div>
                </div>
            )}

            {showWarning && (
                <WarningModal
                    message={warningMessage}
                    onClose={() => setShowWarning(false)}
                />
            )}
        </>
    );
};

export default GetKitchenSpeedreport;