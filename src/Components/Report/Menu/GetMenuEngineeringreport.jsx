import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import StarIcon from '@mui/icons-material/Star';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ExtensionIcon from '@mui/icons-material/Extension';
import PetsIcon from '@mui/icons-material/Pets';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import Tooltip from '@mui/material/Tooltip';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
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
import '../../../Scss/Report/MenuEngineeringReport/getmenuengineeringreport.scss';

const GetMenuEngineeringreport = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { hasAiAccess } = useSubscriptionModules();
    const [aiMenuHint, setAiMenuHint] = useState(null);
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [rows, setRows] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [quadrantCounts, setQuadrantCounts] = useState({ stars: 0, plowhorses: 0, puzzles: 0, dogs: 0 });
    const [averages, setAverages] = useState({ avgVolume: 0, avgMargin: 0 });
    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');

    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalRevenue');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedFiscalYear, selectedBranch, debouncedSearch, selectedCategoryFilter]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setTotalRecords(0);
                setTotalPages(1);
                setQuadrantCounts({ stars: 0, plowhorses: 0, puzzles: 0, dogs: 0 });
                setAverages({ avgVolume: 0, avgMargin: 0 });
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetMenuEngineeringReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (selectedCategoryFilter && selectedCategoryFilter !== 'ALL') params.append('quadrantFilter', selectedCategoryFilter);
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
                    setQuadrantCounts(result?.quadrantCounts || { stars: 0, plowhorses: 0, puzzles: 0, dogs: 0 });
                    setAverages(result?.averages || { avgVolume: 0, avgMargin: 0 });

                    const summary = (result?.menuEngineeringSummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setRows(summary);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : summary.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || summary.length) / pageSize) || 1);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedCategoryFilter]);

    useEffect(() => {
        if (!hasAiAccess || !ownerId || !token || !selectedBranch) {
            setAiMenuHint(null);
            return;
        }
        const fetchMenuHint = async () => {
            try {
                const res = await fetch(
                    `${adminPanelBackendPath}/Owner/AI/Insights/${ownerId}/${selectedBranch}?status=active&insightType=MENU_OPTIMIZATION`,
                    { headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' } }
                );
                const json = await res.json().catch(() => ({}));
                if (res.ok && Array.isArray(json.insights) && json.insights.length > 0) {
                    setAiMenuHint(json.insights[0]);
                } else {
                    setAiMenuHint(null);
                }
            } catch {
                setAiMenuHint(null);
            }
        };
        fetchMenuHint();
    }, [adminPanelBackendPath, hasAiAccess, ownerId, selectedBranch, token]);

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore className="sort-icon" />;
        return sortDirection === 'asc' ? (
            <ArrowUpward className="sort-icon active" />
        ) : (
            <ArrowDownward className="sort-icon active" />
        );
    };

    const getQuadrantInfo = (classification) => {
        switch (classification) {
            case 'Star':
                return {
                    title: translations.starstitle,
                    icon: '⭐',
                    badgeColor: '#eab308',
                    borderColor: '#eab308',
                    description: translations.starsdesc
                };
            case 'Plowhorse':
                return {
                    title: translations.plowhorsestitle,
                    icon: '🐴',
                    badgeColor: '#3b82f6',
                    borderColor: '#3b82f6',
                    description: translations.plowhorsesdesc
                };
            case 'Puzzle':
                return {
                    title: translations.puzzlestitle,
                    icon: '🧩',
                    badgeColor: '#a855f7',
                    borderColor: '#a855f7',
                    description: translations.puzzlesdesc
                };
            case 'Dog':
                return {
                    title: translations.dogstitle,
                    icon: '🐕',
                    badgeColor: '#ef4444',
                    borderColor: '#ef4444',
                    description: translations.dogsdesc
                };
            default:
                return {
                    title: classification,
                    icon: '',
                    badgeColor: '#64748b',
                    borderColor: '#64748b',
                    description: ''
                };
        }
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {loading ? (
                <TableSkeleton columns={9} rows={8} />
            ) : (
                <>
                    {/* KPI Cards */}
                    <div className="kpi-summary-cards">
                        <div className="kpi-card warning" onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'STAR' ? 'ALL' : 'STAR'); setCurrentPage(1); }}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.stars}</span>
                                <span className="kpi-value">{quadrantCounts.stars}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <StarIcon />
                            </div>
                        </div>
                        <div className="kpi-card info" onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'PLOWHORSE' ? 'ALL' : 'PLOWHORSE'); setCurrentPage(1); }}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.plowhorses}</span>
                                <span className="kpi-value">{quadrantCounts.plowhorses}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <TrendingUpIcon />
                            </div>
                        </div>
                        <div className="kpi-card highlight" onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'PUZZLE' ? 'ALL' : 'PUZZLE'); setCurrentPage(1); }}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.puzzles}</span>
                                <span className="kpi-value">{quadrantCounts.puzzles}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ExtensionIcon />
                            </div>
                        </div>
                        <div className="kpi-card negative" onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'DOG' ? 'ALL' : 'DOG'); setCurrentPage(1); }}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.dogs}</span>
                                <span className="kpi-value">{quadrantCounts.dogs}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <PetsIcon />
                            </div>
                        </div>
                    </div>

                    {/* Filter Pills */}
                    {aiMenuHint && (
                        <div className="alert alert-light border d-flex align-items-center justify-content-between gap-3 flex-wrap mb-3">
                            <div className="d-flex align-items-center gap-2">
                                <AutoAwesomeIcon sx={{ color: 'var(--primary-color)', fontSize: 20 }} />
                                <div>
                                    <strong>{aiMenuHint.title}:</strong>{' '}
                                    <span>{aiMenuHint.summary}</span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="ai-inline-helper-btn"
                                onClick={() =>
                                    window.dispatchEvent(
                                        new CustomEvent('savoryops:open-ai-copilot', {
                                            detail: { prompt: translations.menumargincopilotprompt },
                                        })
                                    )
                                }
                            >
                                {translations.askcopilot}
                            </button>
                        </div>
                    )}
                    <div className="filter-pills-bar">
                        <button
                            className={`pill-btn ${selectedCategoryFilter === 'ALL' ? 'active' : ''}`}
                            onClick={() => { setSelectedCategoryFilter('ALL'); setCurrentPage(1); }}
                        >
                            {translations.allitems} ({quadrantCounts.stars + quadrantCounts.plowhorses + quadrantCounts.puzzles + quadrantCounts.dogs})
                        </button>
                        <button
                            className={`pill-btn ${selectedCategoryFilter === 'STAR' ? 'active' : ''}`}
                            onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'STAR' ? 'ALL' : 'STAR'); setCurrentPage(1); }}
                        >
                            ⭐ {translations.stars} ({quadrantCounts.stars})
                        </button>
                        <button
                            className={`pill-btn ${selectedCategoryFilter === 'PLOWHORSE' ? 'active' : ''}`}
                            onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'PLOWHORSE' ? 'ALL' : 'PLOWHORSE'); setCurrentPage(1); }}
                        >
                            🐴 {translations.plowhorses} ({quadrantCounts.plowhorses})
                        </button>
                        <button
                            className={`pill-btn ${selectedCategoryFilter === 'PUZZLE' ? 'active' : ''}`}
                            onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'PUZZLE' ? 'ALL' : 'PUZZLE'); setCurrentPage(1); }}
                        >
                            🧩 {translations.puzzles} ({quadrantCounts.puzzles})
                        </button>
                        <button
                            className={`pill-btn ${selectedCategoryFilter === 'DOG' ? 'active' : ''}`}
                            onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === 'DOG' ? 'ALL' : 'DOG'); setCurrentPage(1); }}
                        >
                            🐕 {translations.dogs} ({quadrantCounts.dogs})
                        </button>
                    </div>

                    <div className="tablediv">
                        <table className="menuengineeringtable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('itemname')}>
                                        {translations.itemname} {renderSortIcon('itemname')}
                                    </th>
                                    <th onClick={() => sortData('category')}>
                                        {translations.category} {renderSortIcon('category')}
                                    </th>
                                    <th onClick={() => sortData('classification')}>
                                        {translations.classification} {renderSortIcon('classification')}
                                    </th>
                                    <th onClick={() => sortData('unitPrice')}>
                                        {translations.sellingprice} {renderSortIcon('unitPrice')}
                                    </th>
                                    <th onClick={() => sortData('unitCost')}>
                                        {translations.unitcost} {renderSortIcon('unitCost')}
                                    </th>
                                    <th onClick={() => sortData('contributionMargin')}>
                                        {translations.contributionmargin} {renderSortIcon('contributionMargin')}
                                    </th>
                                    <th onClick={() => sortData('totalQty')}>
                                        {translations.totalqty} {renderSortIcon('totalQty')}
                                    </th>
                                    <th onClick={() => sortData('totalRevenue')}>
                                        {translations.totalrevenue} {renderSortIcon('totalRevenue')}
                                    </th>
                                    <th>{translations.recommendation}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length > 0 ? (
                                    rows.map((row, idx) => (
                                        <tr key={row.itemid || row.itemname || idx}>
                                            <td className="font-semibold">
                                                {row.itemname}
                                                {!row.hasRecipe && (
                                                    <span className="recipe-unassigned-tag">
                                                        {translations.norecipe}
                                                    </span>
                                                )}
                                            </td>
                                            <td>{row.category}</td>
                                            <td>
                                                {(() => {
                                                    const qInfo = getQuadrantInfo(row.classification);
                                                    return (
                                                        <Tooltip
                                                            title={
                                                                <div className="qinfo-tooltip">
                                                                    <div className="qinfo-header">
                                                                        <span className="qinfo-icon">{qInfo.icon}</span>
                                                                        <span className={`qinfo-title badge-${row.classification}`}>
                                                                            {qInfo.title}
                                                                        </span>
                                                                    </div>
                                                                    <div className={`qinfo-desc ${row.recommendation ? 'has-rec' : ''}`}>
                                                                        {qInfo.description}
                                                                    </div>
                                                                    {row.recommendation && (
                                                                        <div className="qinfo-action">
                                                                            <span className="qinfo-action-label">{translations.action}: </span>{row.recommendation}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            }
                                                            arrow
                                                            placement="top"
                                                            componentsProps={{
                                                                tooltip: {
                                                                    sx: {
                                                                        backgroundColor: '#1e293b',
                                                                        borderRadius: '8px',
                                                                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)',
                                                                        border: `1px solid ${qInfo.borderColor}55`,
                                                                        p: 0,
                                                                    }
                                                                },
                                                                arrow: {
                                                                    sx: {
                                                                        color: '#1e293b',
                                                                    }
                                                                }
                                                            }}
                                                        >
                                                            <span
                                                                className={`classification-badge ${row.classification}`}
                                                            >
                                                                {row.classification === 'Star' && `⭐ ${translations.star}`}
                                                                {row.classification === 'Plowhorse' && `🐴 ${translations.plowhorse}`}
                                                                {row.classification === 'Puzzle' && `🧩 ${translations.puzzle}`}
                                                                {row.classification === 'Dog' && `🐕 ${translations.dog}`}
                                                            </span>
                                                        </Tooltip>
                                                    );
                                                })()}
                                            </td>
                                            <td>{formatAmount(row.unitPrice)}</td>
                                            <td>{formatAmount(row.unitCost)}</td>
                                            <td className={`font-semibold ${row.contributionMargin >= averages.avgMargin ? 'text-success-color' : 'text-danger-color'}`}>
                                                {formatAmount(row.contributionMargin)} ({row.marginPercentage}%)
                                            </td>
                                            <td>
                                                <strong>{row.totalQty}</strong>
                                            </td>
                                            <td className="font-semibold text-primary-color">
                                                {formatAmount(row.totalRevenue)}
                                            </td>
                                            <td className="recommendation-cell">
                                                {row.recommendation}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="9">{translations.norecordsfound}</td>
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

export default GetMenuEngineeringreport;
