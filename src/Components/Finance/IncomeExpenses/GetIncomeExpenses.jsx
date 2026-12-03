import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Finance/IncomeExpenses/getincomeexpenses.scss";

const GetIncomeExpenses = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { currencyDetails } = useBranchFiscal();
    const { canEdit, canDelete } = usePermissions();
    const showActionColumn = canEdit('financeIncomeExpenses') || canDelete('financeIncomeExpenses');
    const navigate = useNavigate();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedTransaction, setSelectedTransaction] = useState(null);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortTransactions = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const fetchTransactions = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setTransactions([]);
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
            if (debouncedSearch && debouncedSearch.trim()) {
                params.append("search", debouncedSearch.trim());
            }
            if (sortColumn) {
                params.append("sortBy", sortColumn);
                params.append("order", sortDirection);
            }

            const url = `${adminPanelBackendPath}/Owner/Finance/GetTransactions/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setTransactions(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setTransactions(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else if (Array.isArray(data.transactions)) {
                    setTransactions(data.transactions);
                    setTotalRecords(data.transactions.length);
                    setTotalPages(Math.ceil(data.transactions.length / pageSize) || 1);
                } else {
                    setTransactions([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteClick = (transaction) => {
        setIsModalOpen(true);
        setSelectedTransaction(transaction);
    };

    const deleteTransaction = async (transactionId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Finance/DeleteTransaction/${ownerId}/${transactionId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setTransactions(prev => prev.filter(t => t._id !== transactionId));
                setSuccessMessage(translations.deleteincomeexpensesuccessfull);
                fetchTransactions();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Transaction not found": translations.transactionnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
            setIsModalOpen(false);
        }
    };

    useEffect(() => {
        fetchTransactions();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, selectedFiscalYear, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, debouncedSearch]);

    const visibleTransactions = transactions;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="incomeexpensestable">
                        <thead>
                            <tr>
                                <th onClick={() => sortTransactions("transactiondate")}>
                                    {translations.date} {renderSortIcon("transactiondate")}
                                </th>
                                <th onClick={() => sortTransactions("type")}>
                                    {translations.transactiontype} {renderSortIcon("type")}
                                </th>
                                <th onClick={() => sortTransactions("categoryname")}>
                                    {translations.category} {renderSortIcon("categoryname")}
                                </th>
                                <th onClick={() => sortTransactions("amount")}>
                                    {translations.transactionamount} {renderSortIcon("amount")}
                                </th>
                                <th onClick={() => sortTransactions("paymentmethod")}>
                                    {translations.paymentmethod} {renderSortIcon("paymentmethod")}
                                </th>
                                <th>{translations.paidtoorreceivedfrom}</th>
                                <th>{translations.referenceno}</th>
                                {showActionColumn && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {visibleTransactions.length > 0 ? (
                                visibleTransactions.map((item) => (
                                    <tr key={item._id}>
                                        <td>{item.transactiondate}</td>
                                        <td>
                                            <span className={`type-badge ${item.type}`}>
                                                {item.type === 'income' ? translations.income : translations.expense}
                                            </span>
                                        </td>
                                        <td>{item.categoryname}</td>
                                        <td className={item.type === 'income' ? "font-bold text-success-color" : "font-bold text-danger-color"}>
                                            {item.type === 'income' ? "+" : "-"}{formatCurrencyFromDetails(item.amount, item.currencysymbol ? item : currencyDetails)}
                                        </td>
                                        <td>{item.paymentmethod}</td>
                                        <td>{item.paidtoorreceivedfrom || "-"}</td>
                                        <td>{item.referenceno || "-"}</td>
                                        {showActionColumn && (
                                            <td>
                                                <div className="action-buttons-cell">
                                                    {canEdit('financeIncomeExpenses') && (
                                                        <EditButton onClick={() => navigate(`/Finance/EditIncomeExpense/${item._id}`)} />
                                                    )}
                                                    {canDelete('financeIncomeExpenses') && (
                                                        <DeleteButton onClick={() => handleDeleteClick(item)} />
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={showActionColumn ? 8 : 7}>
                                        {translations.notransactionsfound}
                                    </td>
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

            {isModalOpen && (
                <DeleteModal
                    open={isModalOpen}
                    onClose={() => { setIsModalOpen(false); setSelectedTransaction(null); }}
                    onDelete={() => deleteTransaction(selectedTransaction?._id)}
                    name={selectedTransaction?.categoryname}
                    message={selectedTransaction?.type === 'income' ? translations.income : translations.expense}
                    headingname={translations.deleteincomeexpense}
                    isLoading={isDeleting}
                />
            )}
        </>
    );
};

export default GetIncomeExpenses;