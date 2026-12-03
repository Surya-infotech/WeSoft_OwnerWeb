import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import DangerousOutlinedIcon from '@mui/icons-material/DangerousOutlined';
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
import '../../../Scss/Report/APAgingReport/apagingreport.scss';

const GetAPAgingreport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    supplierFilter,
    riskFilter,
    onSuppliersLoaded,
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
        totalOutstanding: 0,
        current: 0,
        overdue30: 0,
        overdue60: 0,
        overdue90: 0,
    });
    const [suppliersList, setSuppliersList] = useState([]);

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalDue');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedFiscalYear, selectedBranch, supplierFilter, riskFilter, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setSuppliersList([]);
                setSummary({
                    totalOutstanding: 0,
                    current: 0,
                    overdue30: 0,
                    overdue60: 0,
                    overdue90: 0,
                });
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                const response = await fetch(
                    `${adminPanelBackendPath}/Owner/Report/GetAPAgingReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`,
                    {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                    }
                );

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setSummary(result?.summary || {
                        totalOutstanding: 0,
                        current: 0,
                        overdue30: 0,
                        overdue60: 0,
                        overdue90: 0,
                    });
                    const listData = (result?.suppliersList || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setSuppliersList(listData);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(listData.length);
                        setTotalPages(Math.ceil(listData.length / pageSize) || 1);
                    }
                    if (onSuppliersLoaded && Array.isArray(result?.suppliers)) {
                        onSuppliersLoaded(result.suppliers);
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
                console.log('Error fetching Accounts Payable Aging report data:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const formatAmount = (val) =>
        formatCurrencyFromDetails(val || 0, suppliersList[0] || currencyDetails || {}, reportTableCurrencyOptions);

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

    const visibleSuppliers = suppliersList;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* 5 KPI Summary Aging Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totaloutstanding}</span>
                        <span className="kpi-value">{formatAmount(summary.totalOutstanding)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.currentaging}</span>
                        <span className="kpi-value">{formatAmount(summary.current)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.overdue30aging}</span>
                        <span className="kpi-value">{formatAmount(summary.overdue30)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.overdue60aging}</span>
                        <span className="kpi-value">{formatAmount(summary.overdue60)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ErrorOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.overdue90aging}</span>
                        <span className="kpi-value">{formatAmount(summary.overdue90)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <DangerousOutlinedIcon />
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
                                <th onClick={() => sortData('suppliername')}>
                                    {translations.supplier} {renderSortIcon('suppliername')}
                                </th>
                                <th onClick={() => sortData('invoiceCount')}>
                                    {translations.invoices} {renderSortIcon('invoiceCount')}
                                </th>
                                <th onClick={() => sortData('current')}>
                                    {translations.currentaging} {renderSortIcon('current')}
                                </th>
                                <th onClick={() => sortData('overdue30')}>
                                    {translations.overdue30aging} {renderSortIcon('overdue30')}
                                </th>
                                <th onClick={() => sortData('overdue60')}>
                                    {translations.overdue60aging} {renderSortIcon('overdue60')}
                                </th>
                                <th onClick={() => sortData('overdue90')}>
                                    {translations.overdue90aging} {renderSortIcon('overdue90')}
                                </th>
                                <th onClick={() => sortData('totalDue')}>
                                    {translations.totaldue} {renderSortIcon('totalDue')}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleSuppliers.length === 0 ? (
                                <tr>
                                    <td colSpan="8">{translations.norecordsfound}</td>
                                </tr>
                            ) : (
                                visibleSuppliers.map((sup) => (
                                    <tr key={sup._id || sup.supplierid || sup.suppliername}>
                                        <td>{sup.suppliername}</td>
                                        <td>{sup.invoiceCount}</td>
                                        <td>{formatAmount(sup.current)}</td>
                                        <td>{formatAmount(sup.overdue30)}</td>
                                        <td>{formatAmount(sup.overdue60)}</td>
                                        <td>{formatAmount(sup.overdue90)}</td>
                                        <td className="font-semibold">{formatAmount(sup.totalDue)}</td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <Tooltip title={translations.viewsupplierstatement} arrow>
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

export default GetAPAgingreport;