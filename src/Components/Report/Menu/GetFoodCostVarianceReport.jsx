import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import PieChartOutlineIcon from '@mui/icons-material/PieChartOutline';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import '../../../Scss/Report/FoodCostVarianceReport/foodcostvariancereport.scss';

const GetFoodCostVarianceReport = ({
    searchValue,
    selectedBranch,
    categoryFilter,
    healthFilter,
    onCategoriesLoaded
}) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { ownerId, logoutUser } = useAuth();
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [foodCostData, setFoodCostData] = useState([]);
    const [kpis, setKpis] = useState({
        totalItems: 0,
        avgFoodCost: 0,
        bestMarginItem: null,
        highCostCount: 0
    });
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('foodCostPercent');
    const [sortDirection, setSortDirection] = useState('desc');

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, categoryFilter, healthFilter, debouncedSearch]);

    const formatAmount = (amount) => {
        return formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);
    };

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedBranch) {
                setFoodCostData([]);
                setTotalRecords(0);
                setTotalPages(1);
                setKpis({ totalItems: 0, avgFoodCost: 0, bestMarginItem: null, highCostCount: 0 });
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetFoodCostVarianceReport/${ownerId}/${selectedBranch}`;
                const params = new URLSearchParams();
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (healthFilter && healthFilter !== 'all') params.append('healthFilter', healthFilter);
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setKpis(result.kpis || { totalItems: 0, avgFoodCost: 0, bestMarginItem: null, highCostCount: 0 });
                    const summary = Array.isArray(result.foodCostSummary) ? result.foodCostSummary : [];
                    const mapped = summary.map(item => ({ ...curDetails, ...item }));
                    setFoodCostData(mapped);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : mapped.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || mapped.length) / pageSize) || 1);

                    if (onCategoriesLoaded) {
                        const set = new Set();
                        summary.forEach(i => {
                            if (i.category && i.category !== 'General') set.add(i.category);
                        });
                        if (set.size === 0) {
                            summary.forEach(i => {
                                if (i.category) set.add(i.category);
                            });
                        }
                        onCategoriesLoaded(Array.from(set).sort());
                    }
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch (error) {
                console.error('Error fetching food cost variance report:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedBranch, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, healthFilter]);

    const handleSort = (col) => {
        const direction = sortColumn === col && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(col);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (col) => {
        if (sortColumn !== col) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.menuitemsanalyzed}</span>
                        <span className="kpi-value">{kpis.totalItems}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <RestaurantMenuIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.averagefoodcost}</span>
                        <span className="kpi-value">
                            {Number(kpis.avgFoodCost || 0).toFixed(1)}%
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <PieChartOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.topprofititem}</span>
                        <span className="kpi-value">
                            {kpis.bestMarginItem || '—'}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.highcostitems}</span>
                        <span className="kpi-value">{kpis.highCostCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
                    </div>
                </div>
            </div>

            {/* Table */}
            {loading ? (
                <TableSkeleton columns={9} rows={8} />
            ) : (
                <div className="tablediv">
                    <table className="assetreporttable payablestable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSort('itemName')}>
                                    {translations.menuitem} {renderSortIcon('itemName')}
                                </th>
                                <th>{translations.category}</th>
                                <th onClick={() => handleSort('price')}>
                                    {translations.sellingprice} {renderSortIcon('price')}
                                </th>
                                <th onClick={() => handleSort('recipeCost')}>
                                    {translations.recipecost} ({translations.recipebom}) {renderSortIcon('recipeCost')}
                                </th>
                                <th onClick={() => handleSort('foodCostPercent')}>
                                    {translations.foodcostpercent} {renderSortIcon('foodCostPercent')}
                                </th>
                                <th onClick={() => handleSort('grossMarginAmount')}>
                                    {translations.grossmargin} {renderSortIcon('grossMarginAmount')}
                                </th>
                                <th onClick={() => handleSort('grossMarginPercent')}>
                                    {translations.grossmargin} % {renderSortIcon('grossMarginPercent')}
                                </th>
                                <th onClick={() => handleSort('health')}>
                                    {translations.status} {renderSortIcon('health')}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {foodCostData.length === 0 ? (
                                <tr>
                                    <td colSpan="9">{translations.norecordsfound}</td>
                                </tr>
                            ) : (
                                foodCostData.map(item => (
                                    <tr key={item._id || item.itemid || item.itemName}>
                                        <td>{item.itemName}</td>
                                        <td>{item.category}</td>
                                        <td>{formatAmount(item.price)}</td>
                                        <td>{formatAmount(item.recipeCost)}</td>
                                        <td>
                                            {item.recipeCost > 0 ? `${Number(item.foodCostPercent).toFixed(1)}%` : '—'}
                                        </td>
                                        <td className="font-semibold">
                                            {formatAmount(item.grossMarginAmount)}
                                        </td>
                                        <td>
                                            {item.recipeCost > 0 && item.price > 0 ? `${Number(item.grossMarginPercent).toFixed(1)}%` : '—'}
                                        </td>
                                        <td>
                                            <span className={`badge-status ${item.health === 'Profitable' ? 'received' : item.health === 'Moderate' ? 'in_transit' : item.health === 'High Cost' ? 'dispatched' : 'cancelled'}`}>
                                                {item.health}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <Tooltip title={item.hasRecipe ? `${translations.vieweditprefix} ${translations.recipebom}` : `${translations.add} ${translations.recipebom}`} arrow>
                                                    <IconButton
                                                        size="small"
                                                        className="edit-icon"
                                                        onClick={() => navigate('/Inventory/Recipes')}
                                                    >
                                                        <MenuBookOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                selectedPageSize={pageSize}
                pageSizeOptions={[10, 15, 20, 50]}
                onPageChange={(p) => setCurrentPage(p)}
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetFoodCostVarianceReport;
