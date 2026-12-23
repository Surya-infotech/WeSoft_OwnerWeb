import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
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
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/ItemWise/getitemwisereport.scss';

const GetItemwiseReport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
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
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [serverKpis, setServerKpis] = useState(null);
    const [sortColumn, setSortColumn] = useState('totalAmount');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const fromDate = externalDateFilter?.fromDate || '';
    const toDate = externalDateFilter?.toDate || '';

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [fromDate, toDate, selectedFiscalYear, selectedBranch, debouncedSearch]);

    const resolveTotal = (row) => row.totalrevenue ?? row.totalAmount ?? row.totalRevenue ?? 0;
    const resolveQty = (row) => row.totalquantity ?? row.totalQty ?? row.totalQuantity ?? 0;

    const kpiSummary = useMemo(() => {
        if (serverKpis) {
            return {
                totalRevenue: serverKpis.totalRevenue,
                totalQty: serverKpis.totalQty,
                topItem: serverKpis.topItem,
                uniqueItems: serverKpis.totalItems,
                totalProfit: 0,
            };
        }
        let totalRevenue = 0;
        let totalQty = 0;
        let totalProfit = 0;
        let topItem = '-';
        let maxQty = -1;
        rows.forEach((r) => {
            const qty = Number(resolveQty(r)) || 0;
            const rev = Number(resolveTotal(r)) || 0;
            totalRevenue += rev;
            totalQty += qty;
            if (r.profit) totalProfit += Number(r.profit) || 0;
            if (qty > maxQty) {
                maxQty = qty;
                topItem = r.itemname || '-';
            }
        });
        return { totalRevenue, totalQty, totalProfit, topItem, uniqueItems: rows.length };
    }, [rows, serverKpis]);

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
                let url = `${adminPanelBackendPath}/Owner/Report/GetItemWiseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                if (fromDate) params.append('fromDate', fromDate);
                if (toDate) params.append('toDate', toDate);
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
                    if (result.kpis) setServerKpis(result.kpis);
                    const raw = Array.isArray(result.itemWiseSummary) ? result.itemWiseSummary : [];
                    setRows(raw.map((row) => ({ ...curDetails, ...row })));
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(raw.length);
                        setTotalPages(Math.ceil(raw.length / pageSize) || 1);
                    }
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, fromDate, toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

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

    const visible = rows;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            
            <div className="kpi-summary-cards">
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalitems}</span>
                        <span className="kpi-value">{kpiSummary.uniqueItems}</span>
                    </div>
                    <div className="kpi-icon-box"><RestaurantMenuIcon /></div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.topitem}</span>
                        <span className="kpi-value">{kpiSummary.topItem}</span>
                    </div>
                    <div className="kpi-icon-box"><StarIcon /></div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalqty}</span>
                        <span className="kpi-value">{kpiSummary.totalQty}</span>
                    </div>
                    <div className="kpi-icon-box"><Inventory2Icon /></div>
                </div>
                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpiSummary.totalRevenue)}</span>
                    </div>
                    <div className="kpi-icon-box"><AttachMoneyIcon /></div>
                </div>
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={6} rows={8} />
            ) : (
                    <div className="table-responsive">
                        <table className="itemwisereporttable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('itemname')}>
                                        {translations.Item} {renderSortIcon('itemname')}
                                    </th>
                                    <th onClick={() => sortData('itemcategoryname')}>
                                        {translations.ItemCategory} {renderSortIcon('itemcategoryname')}
                                    </th>
                                    <th onClick={() => sortData('totalQty')}>
                                        {translations.totalqty} {renderSortIcon('totalQty')}
                                    </th>
                                    <th onClick={() => sortData('totalAmount')}>
                                        {translations.totalamount} {renderSortIcon('totalAmount')}
                                    </th>
                                    <th onClick={() => sortData('profit')}>
                                        {translations.profitmargin} % {renderSortIcon('profit')}
                                    </th>
                                    <th>{translations.frequentaddons}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.length > 0 ? (
                                    visible.map((row, index) => (
                                        <tr key={`${row.itemname ?? ''}-${row.itemcategoryname ?? ''}-${index}`}>
                                            <td className="font-semibold">{row.itemname ?? '—'}</td>
                                            <td>{row.itemcategoryname || '—'}</td>
                                            <td className="font-semibold">{resolveQty(row)}</td>
                                            <td className="font-semibold text-primary">{formatAmount(resolveTotal(row))}</td>
                                            <td>
                                                {row.profit !== null && row.marginPct !== null ? (
                                                    <span className={`margin-pct-tag ${row.marginPct >= 50 ? 'high' : 'low'}`}>
                                                        {formatAmount(row.profit)} ({row.marginPct}%)
                                                    </span>
                                                ) : (
                                                    <span className="no-recipe-cost">{translations.norecipecost}</span>
                                                )}
                                            </td>
                                            <td>
                                                {Array.isArray(row.topAddons) && row.topAddons.length > 0 ? (
                                                    <div className="addons-wrap">
                                                        {row.topAddons.map((ad, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="addon-pill"
                                                            >
                                                                {ad.name} ({ad.count})
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-dash-muted">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="text-center">{translations.norecordsfound}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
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

export default GetItemwiseReport;
