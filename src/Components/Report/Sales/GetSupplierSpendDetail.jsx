import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import VisibilityIcon from '@mui/icons-material/Visibility';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useDebounce from '../../../Hooks/useDebounce';

const GetSupplierSpendDetail = ({
    supplierId,
    selectedFiscalYear,
    selectedBranch,
    searchValue = '',
    statusFilter = 'all',
    dateFilter = { fromDate: null, toDate: null },
    onSupplierLoaded
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const debouncedSearch = useDebounce(searchValue, 350);
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [purchases, setPurchases] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [serverTotalRecords, setServerTotalRecords] = useState(0);
    const [serverTotalPages, setServerTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('purchasedate');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const fromDate = dateFilter?.fromDate || '';
    const toDate = dateFilter?.toDate || '';

    const onSupplierLoadedRef = useRef(onSupplierLoaded);
    useEffect(() => {
        onSupplierLoadedRef.current = onSupplierLoaded;
    }, [onSupplierLoaded]);

    useEffect(() => {
        setCurrentPage(1);
    }, [fromDate, toDate, statusFilter, debouncedSearch, selectedBranch, selectedFiscalYear]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchDetailData = async () => {
            if (!selectedFiscalYear || !selectedBranch || !supplierId) {
                setPurchases([]);
                setServerTotalRecords(0);
                setServerTotalPages(1);
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetSupplierSpendDetailReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}/${encodeURIComponent(supplierId)}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (fromDate) params.append('fromDate', fromDate);
                if (toDate) params.append('toDate', toDate);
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
                        'x-user': 'admin'
                    }
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result.currencyDetails || {};
                    setCurrencyDetails(curDetails);

                    if (result.supplierInfo && onSupplierLoadedRef.current) {
                        onSupplierLoadedRef.current(result.supplierInfo);
                    }

                    const purchaseList = Array.isArray(result.purchases) ? result.purchases : (Array.isArray(result.data) ? result.data : []);
                    setPurchases(purchaseList.map((p) => ({ ...curDetails, ...p })));
                    if (result && typeof result.totalRecords === 'number') {
                        setServerTotalRecords(result.totalRecords);
                        setServerTotalPages(result.totalPages || 1);
                    } else {
                        setServerTotalRecords(purchaseList.length);
                        setServerTotalPages(Math.ceil(purchaseList.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        'Owner not found': translations?.ownernotfound,
                        'Server error': translations?.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                }
            } catch (error) {
                console.error('Error fetching supplier spend detail data:', error);
                setWarningMessage(translations?.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchDetailData();
    }, [
        supplierId,
        selectedFiscalYear,
        selectedBranch,
        fromDate,
        toDate,
        ownerId,
        token,
        adminPanelBackendPath,
        logoutUser,
        navigate,
        currentPage,
        pageSize,
        debouncedSearch,
        sortColumn,
        sortDirection,
        translations
    ]);

    const formatAmount = (val, customObj) =>
        formatCurrencyFromDetails(val || 0, customObj || purchases[0] || currencyDetails || {}, reportTableCurrencyOptions);

    // Filter purchases by search and status
    const filteredPurchases = useMemo(() => {
        return purchases.filter((p) => {
            if (statusFilter && statusFilter !== 'all') {
                const s = p.paymentstatus || 'Pending';
                if (s.toLowerCase() !== statusFilter.toLowerCase()) return false;
            }

            if (searchValue && searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                const inv = String(p.invoicenumber || '').toLowerCase();
                const sup = String(p.suppliername || '').toLowerCase();
                const st = String(p.paymentstatus || '').toLowerCase();
                const amt = String(p.totalamount || '');
                if (!inv.includes(q) && !sup.includes(q) && !st.includes(q) && !amt.includes(q)) {
                    return false;
                }
            }

            return true;
        });
    }, [purchases, statusFilter, searchValue]);

    // KPI Summary
    const summary = useMemo(() => {
        let totalSpend = 0;
        let totalPaid = 0;
        let totalDue = 0;

        filteredPurchases.forEach((p) => {
            const tot = Number(p.totalamount) || 0;
            const paid = Number(p.paidamount) || (p.paymentstatus === 'Paid' ? tot : 0);
            const due = Math.max(0, tot - paid);

            totalSpend += tot;
            totalPaid += paid;
            totalDue += due;
        });

        return {
            totalSpend,
            totalPaid,
            totalDue,
            orderCount: filteredPurchases.length
        };
    }, [filteredPurchases]);

    // Sorting
    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const totalRecords = serverTotalRecords;
    const totalPages = serverTotalPages;
    const paginatedPurchases = purchases;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalinvoiced}</span>
                        <span className="kpi-value">{formatAmount(summary.totalSpend)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <MonetizationOnIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalpaid}</span>
                        <span className="kpi-value">{formatAmount(summary.totalPaid)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.balancedue}</span>
                        <span className="kpi-value">{formatAmount(summary.totalDue)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
                    </div>
                </div>

                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalorders}</span>
                        <span className="kpi-value">{summary.orderCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ShoppingBagOutlinedIcon />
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
                                <th onClick={() => sortData('invoicenumber')}>
                                    {translations.invoiceno} {renderSortIcon('invoicenumber')}
                                </th>
                                <th onClick={() => sortData('purchasedate')}>
                                    {translations.purchasedate} {renderSortIcon('purchasedate')}
                                </th>
                                <th>{translations.items}</th>
                                <th onClick={() => sortData('totalamount')}>
                                    {translations.totalamount} {renderSortIcon('totalamount')}
                                </th>
                                <th className="text-end">{translations.paidamount}</th>
                                <th className="text-end">{translations.balancedue}</th>
                                <th>{translations.status}</th>
                                <th className="no-print">{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedPurchases.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center">
                                        {translations.norecordsfound}
                                    </td>
                                </tr>
                            ) : (
                                paginatedPurchases.map((p) => {
                                    const total = Number(p.totalamount) || 0;
                                    const paid = Number(p.paidamount) || (p.paymentstatus === 'Paid' ? total : 0);
                                    const due = Math.max(0, total - paid);

                                    return (
                                        <tr key={p._id || p.purchaseid || p.invoicenumber}>
                                            <td>{p.invoicenumber || '—'}</td>
                                            <td>{p.purchasedate || '—'}</td>
                                            <td>
                                                <span className="badge-status scheduled">
                                                    {p.items ? p.items.length : 0} {translations.items}
                                                </span>
                                            </td>
                                            <td className="font-semibold text-end">{formatAmount(total, p)}</td>
                                            <td className="font-semibold text-success-color text-end">{formatAmount(paid, p)}</td>
                                            <td className={due > 0 ? 'font-semibold text-danger-color text-end' : 'text-success-color text-end'}>
                                                {formatAmount(due, p)}
                                            </td>
                                            <td>
                                                <span
                                                    className={`badge-status ${
                                                        p.paymentstatus === 'Paid'
                                                            ? 'completed'
                                                            : p.paymentstatus === 'Partial'
                                                            ? 'under_maintenance'
                                                            : 'cancelled'
                                                    }`}
                                                >
                                                    {p.paymentstatus || 'Pending'}
                                                </span>
                                            </td>
                                            <td className="no-print">
                                                <div className="action-buttons-cell">
                                                    <Tooltip title={translations.viewpurchaseinwarddetails} arrow>
                                                        <IconButton
                                                            size="small"
                                                            className="edit-icon"
                                                            onClick={() => navigate(`/Inventory/PurchaseDetail/${p._id || p.purchaseid}`)}
                                                        >
                                                            <VisibilityIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="no-print">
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
            </div>
        </>
    );
};

export default GetSupplierSpendDetail;