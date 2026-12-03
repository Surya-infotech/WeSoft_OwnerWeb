import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Inventory/Adjustments/getadjustment.scss";

const GetAdjustments = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [adjustments, setAdjustments] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");

    const debouncedSearch = useDebounce(searchValue, 350);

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

    const sortAdjustments = (column) => {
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

    const fetchAdjustments = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setAdjustments([]);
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

            const url = `${adminPanelBackendPath}/Owner/Inventory/GetAdjustments/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setAdjustments(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setAdjustments(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setAdjustments([]);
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

    useEffect(() => {
        fetchAdjustments();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, selectedFiscalYear, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, debouncedSearch]);

    const visibleAdjustments = adjustments;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={6} rows={8} />
            ) : (
                <table className="adjustmenttable">
                    <thead>
                        <tr>
                            <th onClick={() => sortAdjustments("createdAt")}>
                                {translations.date} {renderSortIcon("createdAt")}
                            </th>
                            <th onClick={() => sortAdjustments("branchname")}>
                                {translations.branch} {renderSortIcon("branchname")}
                            </th>
                            <th onClick={() => sortAdjustments("ingredientname")}>
                                {translations.ingredient} {renderSortIcon("ingredientname")}
                            </th>
                            <th onClick={() => sortAdjustments("adjustmenttype")}>
                                {translations.adjustmenttype} {renderSortIcon("adjustmenttype")}
                            </th>
                            <th onClick={() => sortAdjustments("quantity")}>
                                {translations.quantity} {renderSortIcon("quantity")}
                            </th>
                            <th>{translations.reason}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleAdjustments.length > 0 ? (
                            visibleAdjustments.map(adj => (
                                <tr key={adj.adjustmentid}>
                                    <td>{adj.createdAt ? adj.createdAt.split("T")[0] : "-"}</td>
                                    <td>{adj.branchname}</td>
                                    <td className="font-semibold">{adj.ingredientname}</td>
                                    <td>{getAdjustmentTypeLabel(adj.adjustmenttype)}</td>
                                    <td className="font-semibold">
                                        {adj.adjustmenttype === "COUNT_CORRECTION_ADD" ? "+" : "-"}
                                        {adj.quantity} {adj.baseunit}
                                    </td>
                                    <td>{adj.reason}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="6">{translations.noadjustmentsfound}</td>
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
    </>);
};

export default GetAdjustments;