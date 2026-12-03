import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import InventoryIcon from "@mui/icons-material/Inventory2";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import LoadingSpinner from "../../../Pages/Custom/LoadingSpinner";
import Pagination from "../../../Pages/Custom/Pagination";
import SearchInput from "../../../Pages/Custom/SearchInput";
import WarningModal from "../../../Pages/Custom/WarningModal";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import useSubscriptionModules from "../../../Hooks/useSubscriptionModules";
import "../../../Scss/Inventory/Dashboard/dashboard.scss";

const InventoryDashboard = ({ selectedBranch }) => {
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { branches } = useBranchFiscal();
    const { hasInventoryAccess } = useSubscriptionModules();
    const navigate = useNavigate();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [lowStockAlerts, setLowStockAlerts] = useState([]);
    const [totalItemsCount, setTotalItemsCount] = useState(0);
    const [pendingTransfersCount, setPendingTransfersCount] = useState(0);
    const [totalValuation, setTotalValuation] = useState(0);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    // Alerts Table Controls
    const [searchValue, setSearchValue] = useState("");
    const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'outofstock' | 'lowstock'
    const [sortCol, setSortCol] = useState(null);
    const [sortDir, setSortDir] = useState("asc");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Active branch details for currency formatting
    const activeBranch = useMemo(() => {
        if (!branches || branches.length === 0) return null;
        if (selectedBranch) {
            return branches.find(b => String(b.branchid) === String(selectedBranch)) || branches[0];
        }
        return branches[0];
    }, [branches, selectedBranch]);

    const fetchDashboardData = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }

        if (!selectedBranch) {
            setLowStockAlerts([]);
            setTotalItemsCount(0);
            setPendingTransfersCount(0);
            setTotalValuation(0);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const url = `${adminPanelBackendPath}/Owner/Inventory/GetInventoryDashboard/${ownerId}/${selectedBranch}`;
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

            if (response.ok && data) {
                setTotalItemsCount(Number(data.totalItemsCount) || 0);
                setLowStockAlerts(Array.isArray(data.lowStockAlerts) ? data.lowStockAlerts : []);
                setTotalValuation(Number(data.totalValuation) || 0);
                setPendingTransfersCount(Number(data.pendingTransfersCount) || 0);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data?.message] || translations.servererror);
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
        fetchDashboardData();
    }, [ownerId, token, adminPanelBackendPath, logoutUser, navigate, selectedBranch]);

    // Sorting Handlers
    const handleSort = (col) => {
        const direction = sortCol === col && sortDir === "asc" ? "desc" : "asc";
        setSortCol(col);
        setSortDir(direction);
    };

    const renderSortIcon = (col) => {
        if (sortCol !== col) {
            return <UnfoldMore fontSize="small" />;
        }
        return sortDir === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    // Filter & Sort Low Stock Alerts
    const filteredAlerts = useMemo(() => {
        let list = lowStockAlerts.filter(alert => {
            const name = (alert.ingredientname || alert.itemname || "").toLowerCase();
            const cat = (alert.category || "").toLowerCase();
            const s = searchValue.toLowerCase().trim();

            const matchesSearch = !s || name.includes(s) || cat.includes(s);
            if (!matchesSearch) return false;

            const stock = Number(alert.currentstock) || 0;
            if (statusFilter === "outofstock" && stock > 0) return false;
            if (statusFilter === "lowstock" && stock <= 0) return false;

            return true;
        });

        if (sortCol) {
            list.sort((a, b) => {
                let valA, valB;
                if (sortCol === "name") {
                    valA = (a.ingredientname || a.itemname || "").toLowerCase();
                    valB = (b.ingredientname || b.itemname || "").toLowerCase();
                } else if (sortCol === "category") {
                    valA = (a.category || "").toLowerCase();
                    valB = (b.category || "").toLowerCase();
                } else if (sortCol === "stock") {
                    valA = Number(a.currentstock) || 0;
                    valB = Number(b.currentstock) || 0;
                } else if (sortCol === "threshold") {
                    valA = Number(a.lowstockthreshold) || 0;
                    valB = Number(b.lowstockthreshold) || 0;
                } else if (sortCol === "status") {
                    valA = Number(a.currentstock) <= 0 ? 0 : 1;
                    valB = Number(b.currentstock) <= 0 ? 0 : 1;
                } else {
                    valA = a[sortCol];
                    valB = b[sortCol];
                }

                if (valA < valB) return sortDir === "asc" ? -1 : 1;
                if (valA > valB) return sortDir === "asc" ? 1 : -1;
                return 0;
            });
        }

        return list;
    }, [lowStockAlerts, searchValue, statusFilter, sortCol, sortDir]);

    const totalRecordsAlerts = filteredAlerts.length;
    const totalPagesAlerts = Math.ceil(totalRecordsAlerts / pageSize) || 1;
    const visibleAlerts = filteredAlerts.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    // Counts for status filter pills
    const outOfStockCount = useMemo(() => {
        return lowStockAlerts.filter(a => Number(a.currentstock) <= 0).length;
    }, [lowStockAlerts]);

    const lowStockCount = useMemo(() => {
        return lowStockAlerts.filter(a => Number(a.currentstock) > 0).length;
    }, [lowStockAlerts]);

    if (loading) return <LoadingSpinner type="dashboard" />;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="InventoryDashboard-container">
            <div className="inventorydashboard-container">
                <h6 className="inventorydashboard-headingname">{translations.inventorydashboard}</h6>
                <div className="inventorydashboard-form-container">

                    {/* KPI Cards */}
                    <div className="inventory-kpi-grid">
                        <div className="inventory-kpi-card income">
                            <div className="kpi-details">
                                <span className="kpi-label">{translations.totalrawmaterials}</span>
                                <h3 className="kpi-value">{totalItemsCount}</h3>
                            </div>
                            <div className="kpi-icon-wrap income">
                                <InventoryIcon />
                            </div>
                        </div>

                        <div className="inventory-kpi-card expense">
                            <div className="kpi-details">
                                <span className="kpi-label">{translations.lowstockitems}</span>
                                <h3 className="kpi-value">{lowStockAlerts.length}</h3>
                            </div>
                            <div className="kpi-icon-wrap expense">
                                <WarningAmberIcon />
                            </div>
                        </div>

                        <div className="inventory-kpi-card balance">
                            <div className="kpi-details">
                                <span className="kpi-label">{translations.stockvaluation}</span>
                                <h3 className="kpi-value">{formatCurrencyFromDetails(totalValuation, activeBranch)}</h3>
                            </div>
                            <div className="kpi-icon-wrap balance">
                                <AccountBalanceWalletIcon />
                            </div>
                        </div>

                        <div className="inventory-kpi-card cash">
                            <div className="kpi-details">
                                <span className="kpi-label">{translations.pendingtransfers}</span>
                                <h3 className="kpi-value">{pendingTransfersCount}</h3>
                            </div>
                            <div className="kpi-icon-wrap cash">
                                <SwapHorizIcon />
                            </div>
                        </div>
                    </div>

                    {/* Low Stock Alerts Section */}
                    <div className="alerts-section">
                        <div className="alerts-section-head">
                            <h5 className="alerts-title">
                                <WarningAmberIcon />
                                {translations.lowstockalerts}
                                {lowStockAlerts.length > 0 && (
                                    <span className="alerts-count-badge">{lowStockAlerts.length}</span>
                                )}
                            </h5>
                            <Link to="/Inventory/Ingredients" className="view-all-link">
                                {translations.viewallitems}
                            </Link>
                        </div>

                        {/* Search & Filter Toolbar */}
                        <div className="alerts-toolbar">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => {
                                    setSearchValue(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />

                            <div className="alerts-filter-pills">
                                <button
                                    type="button"
                                    className={`pill-btn ${statusFilter === "all" ? "active" : ""}`}
                                    onClick={() => {
                                        setStatusFilter("all");
                                        setCurrentPage(1);
                                    }}
                                >
                                    {translations.all} ({lowStockAlerts.length})
                                </button>
                                <button
                                    type="button"
                                    className={`pill-btn pill-danger ${statusFilter === "outofstock" ? "active" : ""}`}
                                    onClick={() => {
                                        setStatusFilter("outofstock");
                                        setCurrentPage(1);
                                    }}
                                >
                                    {translations.outofstock} ({outOfStockCount})
                                </button>
                                <button
                                    type="button"
                                    className={`pill-btn pill-warning ${statusFilter === "lowstock" ? "active" : ""}`}
                                    onClick={() => {
                                        setStatusFilter("lowstock");
                                        setCurrentPage(1);
                                    }}
                                >
                                    {translations.lowstock} ({lowStockCount})
                                </button>
                            </div>
                        </div>

                        {/* Alerts Table */}
                        <div className="tablediv">
                            <table className="itemtable">
                                <thead>
                                    <tr>
                                        <th onClick={() => handleSort("name")}>
                                            {translations.ingredient} {renderSortIcon("name")}
                                        </th>
                                        <th onClick={() => handleSort("category")}>
                                            {translations.category} {renderSortIcon("category")}
                                        </th>
                                        <th onClick={() => handleSort("stock")}>
                                            {translations.currentstock} {renderSortIcon("stock")}
                                        </th>
                                        <th onClick={() => handleSort("threshold")}>
                                            {translations.minthreshold} {renderSortIcon("threshold")}
                                        </th>
                                        <th onClick={() => handleSort("status")}>
                                            {translations.status} {renderSortIcon("status")}
                                        </th>
                                        {hasInventoryAccess && <th>{translations.action}</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleAlerts.length > 0 ? (
                                        visibleAlerts.map((alert, idx) => (
                                            <tr key={`${alert.ingredientid}-${alert.branchid}-${idx}`}>
                                                <td className="font-semibold">{alert.ingredientname || alert.itemname}</td>
                                                <td>{alert.category || "-"}</td>
                                                <td className={`font-bold ${Number(alert.currentstock) <= 0 ? "text-danger-color" : "text-warning-color"}`}>
                                                    {alert.currentstock} {alert.baseunit}
                                                </td>
                                                <td>{alert.lowstockthreshold} {alert.baseunit}</td>
                                                <td>
                                                    <span className={`inv-badge ${Number(alert.currentstock) <= 0 ? "badge-danger" : "badge-warning"}`}>
                                                        {Number(alert.currentstock) <= 0
                                                            ? (translations.outofstock)
                                                            : (translations.lowstock)}
                                                    </span>
                                                </td>
                                                {hasInventoryAccess && (
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="add-new-btn"
                                                            onClick={() => navigate("/Inventory/AddPurchase", {
                                                                state: {
                                                                    prefillIngredientId: alert.ingredientid,
                                                                    prefillBranchId: alert.branchid || selectedBranch
                                                                }
                                                            })}
                                                        >
                                                            {translations.reorder}
                                                        </button>
                                                    </td>
                                                )}
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={hasInventoryAccess ? 6 : 5} className="empty-state-cell">
                                                {lowStockAlerts.length === 0
                                                    ? (translations.allitemshealthy)
                                                    : (translations.nomatchingalerts)}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPagesAlerts}
                            onPageChange={(page) => setCurrentPage(page)}
                            pageSizeOptions={[10, 15, 20, 50]}
                            selectedPageSize={pageSize}
                            onPageSizeChange={(size) => {
                                setPageSize(size);
                                setCurrentPage(1);
                            }}
                            totalRecords={totalRecordsAlerts}
                        />
                    </div>
                </div>
            </div>
        </div>
    </>);
};

export default InventoryDashboard;