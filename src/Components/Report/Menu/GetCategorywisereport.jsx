import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import CategoryIcon from '@mui/icons-material/Category';
import StarIcon from '@mui/icons-material/Star';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Report/CategoryWise/getcategorywisereport.scss';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const GetCategorywiseReport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [rows, setRows] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalAmount');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const fromDate = externalDateFilter?.fromDate || '';
    const toDate = externalDateFilter?.toDate || '';

    useEffect(() => {
        setCurrentPage(1);
    }, [fromDate, toDate, selectedFiscalYear, selectedBranch, debouncedSearch]);

    const resolveTotal = (row) => row.totalrevenue ?? row.totalAmount ?? row.totalRevenue ?? 0;
    const resolveQty = (row) => row.totalquantity ?? row.totalQty ?? row.totalQuantity ?? 0;

    const kpiSummary = useMemo(() => {
        let totalRevenue = 0;
        let totalQty = 0;
        let topCategory = '-';
        let maxQty = -1;
        rows.forEach((r) => {
            const qty = Number(resolveQty(r)) || 0;
            const rev = Number(resolveTotal(r)) || 0;
            totalRevenue += rev;
            totalQty += qty;
            if (qty > maxQty) {
                maxQty = qty;
                topCategory = r.itemcategoryname || '-';
            }
        });
        return { totalRevenue, totalQty, topCategory, totalCategories: rows.length };
    }, [rows]);

    const formatAmount = (val) => formatCurrencyFromDetails(val, rows[0] || currencyDetails || {}, reportTableCurrencyOptions);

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
                let url = `${adminPanelBackendPath}/Owner/Report/GetCategoryWiseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (fromDate) params.append('fromDate', fromDate);
                if (toDate) params.append('toDate', toDate);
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
                    const curDetails = result.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    const raw = Array.isArray(result.categoryWiseSummary) ? result.categoryWiseSummary : [];
                    const mapped = raw.map((row) => ({ ...curDetails, ...row }));
                    setRows(mapped);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : mapped.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || mapped.length) / pageSize) || 1);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, fromDate, toDate, translations, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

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

    const lineAmount = (row) => row.totalAmount ?? row.totalamount ?? 0;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            
            <div className="kpi-summary-cards">
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.categories}</span>
                        <span className="kpi-value">{kpiSummary.totalCategories}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CategoryIcon />
                    </div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.topcategory}</span>
                        <span className="kpi-value">{kpiSummary.topCategory}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <StarIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalqty}</span>
                        <span className="kpi-value">{kpiSummary.totalQty}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <Inventory2Icon />
                    </div>
                </div>
                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpiSummary.totalRevenue)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AttachMoneyIcon />
                    </div>
                </div>
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={4} rows={8} />
            ) : (
                    <table className="categorywisereporttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('itemcategoryname')}>
                                    {translations.ItemCategory} {renderSortIcon('itemcategoryname')}
                                </th>
                                <th onClick={() => sortData('totalQty')}>
                                    {translations.quantitysold} {renderSortIcon('totalQty')}
                                </th>
                                <th onClick={() => sortData('totalAmount')}>
                                    {translations.totalamount} {renderSortIcon('totalAmount')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length > 0 ? (
                                rows.map((row, index) => (
                                    <tr key={`${row.itemcategoryname ?? ''}-${index}`}>
                                        <td>{row.itemcategoryname || '—'}</td>
                                        <td>{resolveQty(row)}</td>
                                        <td>{formatCurrencyFromDetails(lineAmount(row), row, reportTableCurrencyOptions)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="3">{translations.norecordsfound}</td>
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
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetCategorywiseReport;