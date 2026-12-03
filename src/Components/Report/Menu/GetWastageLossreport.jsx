import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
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
import '../../../Scss/Report/WastageLossReport/getwastagelossreport.scss';

const GetWastageLossreport = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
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
    const [totalLossAmount, setTotalLossAmount] = useState(0);
    const [lossByType, setLossByType] = useState({ WASTAGE: 0, EXPIRED: 0, DAMAGE: 0, COUNT_CORRECTION_SUB: 0 });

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
    }, [selectedFiscalYear, selectedBranch, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setTotalRecords(0);
                setTotalPages(1);
                setTotalLossAmount(0);
                setLossByType({ WASTAGE: 0, EXPIRED: 0, DAMAGE: 0, COUNT_CORRECTION_SUB: 0 });
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetWastageReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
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
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setTotalLossAmount(result?.totalLossAmount || 0);
                    setLossByType(result?.lossByType || { WASTAGE: 0, EXPIRED: 0, DAMAGE: 0, COUNT_CORRECTION_SUB: 0 });

                    const summary = (result?.wastageSummary || []).map((item) => ({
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const getAdjustmentTypeLabel = (type) => {
        switch (type) {
            case "WASTAGE":
                return `${translations.wastage} (-)`;
            case "EXPIRED":
                return `${translations.expired} (-)`;
            case "DAMAGE":
            case "DAMAGED":
                return `${translations.damaged} (-)`;
            case "COUNT_CORRECTION_ADD": {
                const text = translations.countcorrectionadd;
                return text.includes("(+)") ? text : `${text} (+)`;
            }
            case "COUNT_CORRECTION_SUB": {
                const text = translations.countcorrectionsub;
                return text.includes("(-)") ? text : `${text} (-)`;
            }
            default:
                return type || "-";
        }
    };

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
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {loading ? (
                <TableSkeleton columns={9} rows={8} />
            ) : (
                <>
                    <div className="kpi-summary-cards">
                        <div className="kpi-card danger">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.monetaryloss}</span>
                                <span className="kpi-value">{formatAmount(totalLossAmount)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <TrendingDownIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.expiredloss}</span>
                                <span className="kpi-value">{formatAmount(lossByType.EXPIRED)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <EventBusyIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.wastageloss}</span>
                                <span className="kpi-value">{formatAmount(lossByType.WASTAGE)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <DeleteOutlineIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.damageloss}</span>
                                <span className="kpi-value">{formatAmount(lossByType.DAMAGE)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <WarningAmberIcon />
                            </div>
                        </div>
                    </div>

                    <div className="tablediv">
                        <table className="wastagereporttable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('rawDate')}>
                                        {translations.date} {renderSortIcon('rawDate')}
                                    </th>
                                    <th onClick={() => sortData('ingredientname')}>
                                        {translations.ingredient} {renderSortIcon('ingredientname')}
                                    </th>
                                    <th onClick={() => sortData('category')}>
                                        {translations.category} {renderSortIcon('category')}
                                    </th>
                                    <th onClick={() => sortData('adjustmenttype')}>
                                        {translations.adjustmenttype} {renderSortIcon('adjustmenttype')}
                                    </th>
                                    <th onClick={() => sortData('quantity')}>
                                        {translations.wastedqty} {renderSortIcon('quantity')}
                                    </th>
                                    <th onClick={() => sortData('unitCost')}>
                                        {translations.unitcost} {renderSortIcon('unitCost')}
                                    </th>
                                    <th onClick={() => sortData('monetaryLoss')}>
                                        {translations.monetaryloss} {renderSortIcon('monetaryLoss')}
                                    </th>
                                    <th>{translations.lossreason}</th>
                                    <th>{translations.adjustedby}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length > 0 ? (
                                    rows.map((row, idx) => (
                                        <tr key={row.adjustmentid || idx}>
                                            <td className="font-semibold">{row.date}</td>
                                            <td className="font-semibold">{row.ingredientname}</td>
                                            <td>{row.category}</td>
                                            <td>
                                                <span className={`waste-badge ${row.adjustmenttype}`}>
                                                    {getAdjustmentTypeLabel(row.adjustmenttype)}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>{row.quantity} {row.baseunit}</strong>
                                            </td>
                                            <td>{formatAmount(row.unitCost)}</td>
                                            <td className="font-semibold text-danger-color">
                                                {formatAmount(row.monetaryLoss)}
                                            </td>
                                            <td>
                                                {row.reason || '-'}
                                            </td>
                                            <td>
                                                {row.adjustedby || '-'}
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

export default GetWastageLossreport;
