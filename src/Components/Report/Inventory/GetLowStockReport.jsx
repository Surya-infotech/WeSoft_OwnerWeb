import { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { calculateLowStockDeficits } from '../../../utils/reportAgingUtils';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import RemoveShoppingCartOutlinedIcon from '@mui/icons-material/RemoveShoppingCartOutlined';
import ShoppingCartCheckoutOutlinedIcon from '@mui/icons-material/ShoppingCartCheckoutOutlined';
import '../../../Scss/Report/LowStockReport/lowstockreport.scss';

const GetLowStockReport = ({
    searchValue = '',
    selectedBranch,
    selectedFiscalYear,
    categoryFilter = 'all',
    urgencyFilter = 'alerts',
    onDataLoaded
}) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { ownerId, token, logoutUser } = useAuth();
    const { branches } = useBranchFiscal();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [rawStock, setRawStock] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState('deficitQty');
    const [sortDirection, setSortDirection] = useState('desc');

    const activeBranchObj = useMemo(() => {
        if (!branches || branches.length === 0) return null;
        if (selectedBranch && selectedBranch !== 'all') {
            return branches.find(b => String(b.branchid) === String(selectedBranch)) || null;
        }
        return branches[0] || null;
    }, [branches, selectedBranch]);

    const formatCurrency = (amount) => {
        return formatCurrencyFromDetails(amount, activeBranchObj || {
            currencysymbol: '$',
            currencyposition: 'prefix'
        });
    };

    const loadStockData = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!selectedBranch || !selectedFiscalYear) {
            setRawStock([]);
            setLoading(false);
            if (onDataLoaded) onDataLoaded([]);
            return;
        }
        try {
            setLoading(true);
            const url = `${backendUrl}/Owner/Report/GetLowStockReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
                setRawStock(list);
                if (onDataLoaded) onDataLoaded(list);
            } else {
                setRawStock([]);
                if (onDataLoaded) onDataLoaded([]);
            }
        } catch {
            setRawStock([]);
            if (onDataLoaded) onDataLoaded([]);
        } finally {
            setLoading(false);
        }
    }, [backendUrl, ownerId, token, logoutUser, navigate, selectedBranch, selectedFiscalYear, onDataLoaded]);

    useEffect(() => {
        loadStockData();
    }, [loadStockData]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchValue, selectedBranch, selectedFiscalYear, categoryFilter, urgencyFilter]);

    // Deficit & reorder calculations
    const analyzed = useMemo(() => {
        return calculateLowStockDeficits(rawStock);
    }, [rawStock]);

    // Filter and sort items
    const displayedItems = useMemo(() => {
        let list = [...analyzed.allItems];

        if (urgencyFilter === 'alerts') {
            list = list.filter(i => i.isOutOfStock || i.isLowStock);
        } else if (urgencyFilter === 'out') {
            list = list.filter(i => i.isOutOfStock);
        } else if (urgencyFilter === 'low') {
            list = list.filter(i => i.isLowStock);
        }

        if (categoryFilter && categoryFilter !== 'all') {
            list = list.filter(i => (i.category || i.categoryname) === categoryFilter);
        }

        if (searchValue.trim()) {
            const q = searchValue.toLowerCase().trim();
            list = list.filter(i =>
                (i.ingredientname || i.itemname || '').toLowerCase().includes(q) ||
                (i.ingredientcode || '').toLowerCase().includes(q) ||
                (i.suppliername || '').toLowerCase().includes(q)
            );
        }

        list.sort((a, b) => {
            let valA = a[sortColumn];
            let valB = b[sortColumn];

            if (typeof valA === 'number' || typeof valB === 'number') {
                valA = Number(valA) || 0;
                valB = Number(valB) || 0;
                return sortDirection === 'asc' ? valA - valB : valB - valA;
            }

            valA = (valA || '').toString().toLowerCase();
            valB = (valB || '').toString().toLowerCase();
            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });

        return list;
    }, [analyzed.allItems, urgencyFilter, categoryFilter, searchValue, sortColumn, sortDirection]);

    const totalRecords = displayedItems.length;
    const totalPages = Math.ceil(totalRecords / pageSize) || 1;
    const visibleItems = displayedItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const handleSort = (col) => {
        if (sortColumn === col) {
            setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortColumn(col);
            setSortDirection('desc');
        }
    };

    const renderSortIcon = (col) => {
        if (sortColumn !== col) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    return (
        <>
            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.trackedingredients}</span>
                        <span className="kpi-value">{analyzed.totalTracked}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <Inventory2OutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.lowstockalerts}</span>
                        <span className="kpi-value">{analyzed.lowStockCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.criticaloutofstock}</span>
                        <span className="kpi-value">{analyzed.outOfStockCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <RemoveShoppingCartOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.reorderbudget}</span>
                        <span className="kpi-value">{formatCurrency(analyzed.totalEstimatedReorderCost)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ShoppingCartCheckoutOutlinedIcon />
                    </div>
                </div>
            </div>

            {/* Table */}
            {loading ? (
                <TableSkeleton columns={8} rows={8} />
            ) : (
                <div className="tablediv">
                    <table className="assetreporttable payablestable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSort('ingredientname')}>
                                    {translations.ingredient} {renderSortIcon('ingredientname')}
                                </th>
                                <th>{translations.code}</th>
                                <th>{translations.category}</th>
                                <th onClick={() => handleSort('currentStock')}>
                                    {translations.currentstock} {renderSortIcon('currentStock')}
                                </th>
                                <th onClick={() => handleSort('minAlert')}>
                                    {translations.minalert} {renderSortIcon('minAlert')}
                                </th>
                                <th onClick={() => handleSort('deficitQty')}>
                                    {translations.deficitqty} {renderSortIcon('deficitQty')}
                                </th>
                                <th onClick={() => handleSort('estReorderCost')}>
                                    {translations.reorderbudget} {renderSortIcon('estReorderCost')}
                                </th>
                                <th onClick={() => handleSort('urgency')}>
                                    {translations.healthstatus} {renderSortIcon('urgency')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleItems.length === 0 ? (
                                <tr>
                                    <td colSpan="8">{translations.norecordsfound}</td>
                                </tr>
                            ) : (
                                visibleItems.map((item) => (
                                    <tr key={item._id || item.ingredientid || item.ingredientcode}>
                                        <td>{item.ingredientname || item.itemname}</td>
                                        <td>{item.ingredientcode || '—'}</td>
                                        <td>{item.category || item.categoryname || '—'}</td>
                                        <td>{item.currentStock} {item.baseunit || ''}</td>
                                        <td>{item.minAlert} {item.baseunit || ''}</td>
                                        <td>{item.deficitQty > 0 ? `+${item.deficitQty} ${item.baseunit || ''}`.trim() : `0 ${item.baseunit || ''}`.trim()}</td>
                                        <td>{formatCurrency(item.estReorderCost)}</td>
                                        <td>
                                            <span className={`badge-status ${item.isOutOfStock ? 'cancelled' : item.isLowStock ? 'dispatched' : 'received'}`}>
                                                {item.isOutOfStock ? translations.outofstock : item.isLowStock ? translations.lowstock : translations.healthy}
                                            </span>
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

export default GetLowStockReport;
