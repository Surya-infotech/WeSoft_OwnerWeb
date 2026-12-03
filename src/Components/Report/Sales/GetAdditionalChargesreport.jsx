import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import ReceiptIcon from '@mui/icons-material/Receipt';
import CategoryIcon from '@mui/icons-material/Category';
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
import '../../../Scss/Report/AdditionalChargesReport/getadditionalchargesreport.scss';

const GetAdditionalChargesreport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
}) => {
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
    const [grandTotalCharges, setGrandTotalCharges] = useState(0);
    const [ordersWithChargesCount, setOrdersWithChargesCount] = useState(0);
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalAmount');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setGrandTotalCharges(0);
                setOrdersWithChargesCount(0);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetAdditionalChargesReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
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
                    setGrandTotalCharges(result?.grandTotalCharges || 0);
                    setOrdersWithChargesCount(result?.ordersWithChargesCount || 0);

                    const summary = (result?.chargesSummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setRows(summary);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(summary.length);
                        setTotalPages(Math.ceil(summary.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                }
            } catch (error) {
                console.log('Error fetching additional charges report data:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount, rows[0] || currencyDetails || {}, reportTableCurrencyOptions);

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

    const paginatedRows = rows;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {loading ? (
                <TableSkeleton columns={7} rows={8} />
            ) : (
                <>
                    <div className="kpi-summary-cards">
                        <div className="kpi-card primary">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.totalcollected}</span>
                                <span className="kpi-value">{formatAmount(grandTotalCharges)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <AttachMoneyIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.orderswithcharge}</span>
                                <span className="kpi-value">{ordersWithChargesCount}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ReceiptIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.chargetypes}</span>
                                <span className="kpi-value">{rows.length}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <CategoryIcon />
                            </div>
                        </div>
                    </div>

                    <div className="tablediv">
                        <table className="chargesreporttable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('name')}>
                                        {translations.chargename} {renderSortIcon('name')}
                                    </th>
                                    <th onClick={() => sortData('source')}>
                                        {translations.category} {renderSortIcon('source')}
                                    </th>
                                    <th onClick={() => sortData('chargetype')}>
                                        {translations.chargetype} {renderSortIcon('chargetype')}
                                    </th>
                                    <th onClick={() => sortData('chargevalue')}>
                                        {translations.chargevalue} {renderSortIcon('chargevalue')}
                                    </th>
                                    <th onClick={() => sortData('ordersCount')}>
                                        {translations.orderswithcharge} {renderSortIcon('ordersCount')}
                                    </th>
                                    <th onClick={() => sortData('totalAmount')}>
                                        {translations.totalamount} {renderSortIcon('totalAmount')}
                                    </th>
                                    <th onClick={() => sortData('percentage')}>
                                        {translations.shareofcharges} {renderSortIcon('percentage')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedRows.length > 0 ? (
                                    paginatedRows.map((row, idx) => (
                                        <tr key={row.name || idx}>
                                            <td className="font-semibold">{row.name}</td>
                                            <td>
                                                <span className={`charge-badge ${row.source === 'Special Day Surcharge' ? 'special' : 'fixed'}`}>
                                                    {row.source}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`charge-badge ${row.chargetype === 'percentage' ? 'percentage' : 'fixed'}`}>
                                                    {row.chargetype}
                                                </span>
                                            </td>
                                            <td>
                                                {row.chargetype === 'percentage' ? `${row.chargevalue}%` : formatAmount(row.chargevalue)}
                                            </td>
                                            <td>{row.ordersCount}</td>
                                            <td className="font-semibold text-primary-color">
                                                {formatAmount(row.totalAmount)}
                                            </td>
                                            <td>{row.percentage}%</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="7">{translations.norecordsfound}</td>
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

export default GetAdditionalChargesreport;