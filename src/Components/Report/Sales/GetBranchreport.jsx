import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Report/BranchReport/getbranchreport.scss';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const GetBranchReport = ({ searchValue, selectedFiscalYear, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [branchReportRawData, setBranchReportRawData] = useState([]);
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        const fetchBranchReportData = async () => {
            if (!selectedFiscalYear) {
                setBranchReportRawData([]);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetBranchReport/${ownerId}/${selectedFiscalYear}`;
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
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result.currencyDetails || {};
                    let summaryAsArray = [];
                    if (Array.isArray(result.branchList)) {
                        summaryAsArray = result.branchList.map(item => ({ ...curDetails, ...item }));
                    } else {
                        summaryAsArray = Object.keys(result.branchRevenueSummary || {}).map(branchName => ({
                            branchname: branchName,
                            ...curDetails,
                            ...result.branchRevenueSummary[branchName]
                        }));
                    }
                    setBranchReportRawData(summaryAsArray);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(summaryAsArray.length);
                        setTotalPages(Math.ceil(summaryAsArray.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchBranchReportData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleBranches = branchReportRawData;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="branchreporttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('branchname')}>{translations.branch} {renderSortIcon('branchname')}</th>
                                <th onClick={() => sortData('businessname')}>{translations.Business} {renderSortIcon('businessname')}</th>
                                <th onClick={() => sortData('totalOrderCount')}>{translations.totalorders} {renderSortIcon('totalOrderCount')}</th>
                                <th onClick={() => sortData('totalSubtotalAmount')}>{translations.orderamount} {renderSortIcon('totalSubtotalAmount')}</th>
                                <th onClick={() => sortData('totalDiscount')}>{translations.discount } {renderSortIcon('totalDiscount')}</th>
                                <th onClick={() => sortData('totalTax')}>{translations.totaltax} {renderSortIcon('totalTax')}</th>
                                <th onClick={() => sortData('totalAmount')}>{translations.totalamount} {renderSortIcon('totalAmount')}</th>
                                <th onClick={() => sortData('totalExpense')}>{translations.totalexpense} {renderSortIcon('totalExpense')}</th>
                                <th onClick={() => sortData('netBalance')}>{translations.netbalance} {renderSortIcon('netBalance')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleBranches.length > 0 ? (
                                visibleBranches.map((branch, index) => (
                                    <tr key={index}>
                                        <td>{branch.branchname}</td>
                                        <td>{branch.businessname}</td>
                                        <td>{branch.totalOrderCount}</td>
                                        <td>{formatCurrencyFromDetails(branch.totalSubtotalAmount, branch, reportTableCurrencyOptions)}</td>
                                        <td>
                                            <div>{formatCurrencyFromDetails(branch.totalDiscount || 0, branch, reportTableCurrencyOptions)}</div>
                                            {(Number(branch.totalMembershipDiscount || 0) > 0 || Number(branch.totalCouponDiscount || 0) > 0) && (
                                                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                    {(translations.membershipdiscount )} {formatCurrencyFromDetails(branch.totalMembershipDiscount || 0, branch, reportTableCurrencyOptions)} · {(translations.coupon )} {formatCurrencyFromDetails(branch.totalCouponDiscount || 0, branch, reportTableCurrencyOptions)}
                                                </div>
                                            )}
                                        </td>
                                        <td>{formatCurrencyFromDetails(branch.totalTax, branch, reportTableCurrencyOptions)}</td>
                                        <td className="font-semibold text-success-color">{formatCurrencyFromDetails(branch.totalAmount, branch, reportTableCurrencyOptions)}</td>
                                        <td className="font-semibold text-danger-color">{formatCurrencyFromDetails(branch.totalExpense || 0, branch, reportTableCurrencyOptions)}</td>
                                        <td className={`font-bold ${(branch.netBalance ?? branch.totalAmount) >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                            {formatCurrencyFromDetails(branch.netBalance ?? branch.totalAmount, branch, reportTableCurrencyOptions)}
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
                )}
            </div>
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => setPageSize(size)}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetBranchReport;