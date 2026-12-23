import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import InventoryIcon from "@mui/icons-material/Inventory2";
import RemoveShoppingCartIcon from "@mui/icons-material/RemoveShoppingCart";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from "../../../Pages/Custom/Pagination";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import "../../../Scss/Report/StockBalanceReport/getstockbalancereport.scss";
import useDebounce from "../../../Hooks/useDebounce";

const GetStockBalancereport = ({
    searchValue = "",
    selectedBranch,
    categoryFilter = "all",
    healthFilter = "all",
    onDataLoaded
}) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { branches } = useBranchFiscal();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const debouncedSearch = useDebounce(searchValue, 350);
    const [loading, setLoading] = useState(true);
    const [balanceReport, setBalanceReport] = useState([]);
    const [balanceCurrentPage, setBalanceCurrentPage] = useState(1);
    const [balancePageSize, setBalancePageSize] = useState(10);
    const [serverTotalRecords, setServerTotalRecords] = useState(0);
    const [serverTotalPages, setServerTotalPages] = useState(1);
    const [balanceSortCol, setBalanceSortCol] = useState(null);
    const [balanceSortDir, setBalanceSortDir] = useState("asc");

    const activeBranch = useMemo(() => {
        if (!Array.isArray(branches) || !selectedBranch) return null;
        return branches.find(b => String(b.branchid) === String(selectedBranch)) || null;
    }, [branches, selectedBranch]);

    const fetchBalanceReport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch) {
            setBalanceReport([]);
            setServerTotalRecords(0);
            setServerTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(balanceCurrentPage),
                limit: String(balancePageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (categoryFilter && categoryFilter !== "all") params.append("category", categoryFilter);
            if (balanceSortCol) {
                const colMap = { name: "ingredientname", code: "ingredientcode", category: "category", stock: "currentstock", cost: "costperbaseunit", valuation: "totalvaluation" };
                params.append("sortBy", colMap[balanceSortCol] || balanceSortCol);
                params.append("order", balanceSortDir);
            }

            const url = `${backendUrl}/Owner/Report/GetStockBalanceReport/${ownerId}/${selectedBranch}?${params.toString()}`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                if (data && typeof data.totalRecords === "number") {
                    const list = Array.isArray(data.data) ? data.data : [];
                    setBalanceReport(list);
                    setServerTotalRecords(data.totalRecords);
                    setServerTotalPages(data.totalPages || 1);
                    if (onDataLoaded) onDataLoaded(list);
                } else if (Array.isArray(data)) {
                    setBalanceReport(data);
                    setServerTotalRecords(data.length);
                    setServerTotalPages(Math.ceil(data.length / balancePageSize) || 1);
                    if (onDataLoaded) onDataLoaded(data);
                }
            } else {
                setBalanceReport([]);
                setServerTotalRecords(0);
                setServerTotalPages(1);
                if (onDataLoaded) onDataLoaded([]);
            }
        } catch {
            setBalanceReport([]);
            setServerTotalRecords(0);
            setServerTotalPages(1);
            if (onDataLoaded) onDataLoaded([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBalanceReport();
    }, [ownerId, token, backendUrl, selectedBranch, categoryFilter, balanceCurrentPage, balancePageSize, debouncedSearch, balanceSortCol, balanceSortDir]);

    useEffect(() => {
        setBalanceCurrentPage(1);
    }, [debouncedSearch, selectedBranch, categoryFilter, healthFilter]);

    const totalValuation = useMemo(() => {
        return balanceReport.reduce((acc, row) => acc + (parseFloat(row.totalvaluation) || 0), 0);
    }, [balanceReport]);

    const lowStockCount = useMemo(() => {
        return balanceReport.filter(row => row.islowstock && !row.isoutofstock).length;
    }, [balanceReport]);

    const outOfStockCount = useMemo(() => {
        return balanceReport.filter(row => row.isoutofstock || (Number(row.currentstock) <= 0)).length;
    }, [balanceReport]);

    const uniqueIngredientsCount = useMemo(() => {
        const ids = new Set(balanceReport.map(r => r.ingredientid || r.ingredientname));
        return ids.size;
    }, [balanceReport]);

    const handleSortBalance = (col) => {
        const direction = balanceSortCol === col && balanceSortDir === "asc" ? "desc" : "asc";
        setBalanceSortCol(col);
        setBalanceSortDir(direction);
    };

    const renderSortIcon = (col) => {
        if (balanceSortCol !== col) return <UnfoldMore fontSize="small" />;
        return balanceSortDir === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const totalRecordsBalance = serverTotalRecords;
    const totalPagesBalance = serverTotalPages;
    const visibleBalance = balanceReport;

    return (
        <>
            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalvaluation}</span>
                        <span className="kpi-value">{formatCurrencyFromDetails(totalValuation, activeBranch)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalstockeditems}</span>
                        <span className="kpi-value">{uniqueIngredientsCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <InventoryIcon />
                    </div>
                </div>

                <div className={`kpi-card ${lowStockCount > 0 ? "warning" : ""}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.lowstockitems}</span>
                        <span className="kpi-value">{lowStockCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
                    </div>
                </div>

                <div className={`kpi-card ${outOfStockCount > 0 ? "danger" : ""}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.outofstock}</span>
                        <span className="kpi-value">{outOfStockCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <RemoveShoppingCartIcon />
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={7} rows={8} />
            ) : (
                    <table className="stockbalancetable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSortBalance("name")}>
                                    {translations.ingredient} {renderSortIcon("name")}
                                </th>
                                <th onClick={() => handleSortBalance("code")}>
                                    {translations.ingredientcode} {renderSortIcon("code")}
                                </th>
                                <th onClick={() => handleSortBalance("category")}>
                                    {translations.category} {renderSortIcon("category")}
                                </th>
                                <th onClick={() => handleSortBalance("stock")}>
                                    {translations.currentbalance} {renderSortIcon("stock")}
                                </th>
                                <th onClick={() => handleSortBalance("cost")}>
                                    {translations.costperunit} {renderSortIcon("cost")}
                                </th>
                                <th onClick={() => handleSortBalance("valuation")}>
                                    {translations.totalvaluation} {renderSortIcon("valuation")}
                                </th>
                                <th onClick={() => handleSortBalance("health")}>
                                    {translations.stockhealth} {renderSortIcon("health")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleBalance.length > 0 ? (
                                visibleBalance.map((row, idx) => {
                                    const stockVal = Number(row.currentstock ?? 0);
                                    const costVal = Number(row.costperbaseunit ?? 0);
                                    const valAmount = Number(row.totalvaluation ?? (stockVal * costVal));
                                    const branchCurrency = activeBranch || row;

                                    return (
                                        <tr key={idx}>
                                            <td className="font-semibold">
                                                {row.ingredientname || "-"}
                                            </td>
                                            <td>
                                                {row.ingredientcode || "—"}
                                            </td>
                                            <td>{row.category || translations.general}</td>
                                            <td className={`font-bold ${row.isoutofstock || stockVal <= 0 ? "text-danger-color" : row.islowstock ? "text-warning-color" : "text-success-color"}`}>
                                                {stockVal.toLocaleString()} {row.baseunit || ""}
                                            </td>
                                            <td>{formatCurrencyFromDetails(costVal, branchCurrency)}</td>
                                            <td className="font-bold">{formatCurrencyFromDetails(valAmount, branchCurrency)}</td>
                                            <td>
                                                {row.isoutofstock || stockVal <= 0 ? (
                                                    <span className="inv-badge badge-danger">
                                                        {translations.outofstock}
                                                    </span>
                                                ) : row.islowstock ? (
                                                    <span className="inv-badge badge-warning">
                                                        {translations.lowstock} (&lt; {row.lowstockthreshold})
                                                    </span>
                                                ) : (
                                                    <span className="inv-badge badge-success">
                                                        {translations.healthy}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={7}>{translations.norecordsfound}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            <Pagination
                currentPage={balanceCurrentPage}
                totalPages={totalPagesBalance}
                onPageChange={(page) => setBalanceCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={balancePageSize}
                onPageSizeChange={(size) => setBalancePageSize(size)}
                totalRecords={totalRecordsBalance}
            />
        </>
    );
};

export default GetStockBalancereport;