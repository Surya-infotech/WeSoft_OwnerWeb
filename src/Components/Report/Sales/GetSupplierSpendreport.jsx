import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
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
import '../../../Scss/Report/SupplierSpendReport/supplierspendreport.scss';

const GetSupplierSpendreport = ({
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

    const [currencyDetails, setCurrencyDetails] = useState({});
    const [summary, setSummary] = useState({
        totalSpend: 0,
        totalOrders: 0,
        activeSuppliersCount: 0,
        topSupplier: null,
        totalPaid: 0,
        totalDue: 0,
    });
    const [suppliers, setSuppliers] = useState([]);

    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalSpend');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedFiscalYear, selectedBranch, dateFilter, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setSuppliers([]);
                setSummary({
                    totalSpend: 0,
                    totalOrders: 0,
                    activeSuppliersCount: 0,
                    topSupplier: null,
                    totalPaid: 0,
                    totalDue: 0,
                });
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetSupplierSpendReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setSummary(result?.summary || {
                        totalSpend: 0,
                        totalOrders: 0,
                        activeSuppliersCount: 0,
                        topSupplier: null,
                        totalPaid: 0,
                        totalDue: 0,
                    });
                    const listData = (result?.suppliers || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setSuppliers(listData);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(listData.length);
                        setTotalPages(Math.ceil(listData.length / pageSize) || 1);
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
                console.log('Error fetching Supplier Spend report data:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const formatAmount = (val) =>
        formatCurrencyFromDetails(val || 0, suppliers[0] || currencyDetails || {}, reportTableCurrencyOptions);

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

    const visibleSuppliers = suppliers;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalprocurementspend}</span>
                        <span className="kpi-value">{formatAmount(summary.totalSpend)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <MonetizationOnIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalpurchaseinvoices}</span>
                        <span className="kpi-value">{summary.totalOrders}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ShoppingBagOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.activesuppliers}</span>
                        <span className="kpi-value">{summary.activeSuppliersCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <PeopleAltOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.topvendorbyspend}</span>
                        <span className="kpi-value">
                            {summary.topSupplier ? summary.topSupplier.suppliername : '—'}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <EmojiEventsOutlinedIcon />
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
                                <th onClick={() => sortData('suppliername')}>
                                    {translations.supplier} {renderSortIcon('suppliername')}
                                </th>
                                <th onClick={() => sortData('orderCount')}>
                                    {translations.orders} {renderSortIcon('orderCount')}
                                </th>
                                <th onClick={() => sortData('totalSpend')}>
                                    {translations.totalspend} {renderSortIcon('totalSpend')}
                                </th>
                                <th onClick={() => sortData('totalPaid')}>
                                    {translations.totalpaid} {renderSortIcon('totalPaid')}
                                </th>
                                <th onClick={() => sortData('totalDue')}>
                                    {translations.balancedue} {renderSortIcon('totalDue')}
                                </th>
                                <th onClick={() => sortData('spendShare')}>
                                    {translations.spendshare} {renderSortIcon('spendShare')}
                                </th>
                                <th onClick={() => sortData('averageOrderValue')}>
                                    {translations.avgorder} {renderSortIcon('averageOrderValue')}
                                </th>
                                <th onClick={() => sortData('lastOrderDate')}>
                                    {translations.lastorder} {renderSortIcon('lastOrderDate')}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleSuppliers.length === 0 ? (
                                <tr>
                                    <td colSpan="9">{translations.norecordsfound}</td>
                                </tr>
                            ) : (
                                visibleSuppliers.map((sup) => (
                                    <tr key={sup._id || sup.supplierid || sup.suppliername}>
                                        <td>{sup.suppliername}</td>
                                        <td>{sup.orderCount}</td>
                                        <td className="font-semibold">{formatAmount(sup.totalSpend)}</td>
                                        <td>{formatAmount(sup.totalPaid)}</td>
                                        <td>{formatAmount(sup.totalDue)}</td>
                                        <td>{`${sup.spendShare}%`}</td>
                                        <td>{formatAmount(sup.averageOrderValue)}</td>
                                        <td>{sup.lastOrderDate || '—'}</td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <Tooltip title={translations.viewsupplierdetails} arrow>
                                                    <IconButton
                                                        size="small"
                                                        className="edit-icon"
                                                        onClick={() =>
                                                            navigate(
                                                                `/Report/SupplierSpendDetail/${encodeURIComponent(
                                                                    sup._id || sup.supplierid || sup.suppliername || ''
                                                                )}`
                                                            )
                                                        }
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

export default GetSupplierSpendreport;
