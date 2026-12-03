import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import useDebounce from "../../../Hooks/useDebounce";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import InventoryIcon from "@mui/icons-material/Inventory2";
import BuildIcon from "@mui/icons-material/Build";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import Tooltip from "@mui/material/Tooltip";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from "../../../Pages/Custom/Pagination";
import WarningModal from "../../../Pages/Custom/WarningModal";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import "../../../Scss/Report/AssetReport/assetreport.scss";

const GetAssetValuationreport = ({
    searchValue = "",
    selectedBranch: propSelectedBranch,
    categoryFilter = "all",
    statusFilter = "all",
    onDataLoaded
}) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { selectedBranch: ctxSelectedBranch, branches } = useBranchFiscal();
    const selectedBranch = propSelectedBranch !== undefined ? propSelectedBranch : ctxSelectedBranch;
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [reportData, setReportData] = useState({ assets: [], summary: {} });
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortCol, setSortCol] = useState("assetname");
    const [sortDir, setSortDir] = useState("asc");

    const activeBranch = useMemo(() => {
        if (!Array.isArray(branches) || !selectedBranch) return null;
        return branches.find(b => String(b.branchid || b._id) === String(selectedBranch)) || null;
    }, [branches, selectedBranch]);

    const fetchReport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch) {
            setReportData({ assets: [], summary: {} });
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams();
            params.append("page", String(currentPage));
            params.append("limit", String(pageSize));
            if (categoryFilter && categoryFilter !== "all") params.append("category", categoryFilter);
            if (statusFilter && statusFilter !== "all") params.append("status", statusFilter);
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (sortCol) {
                params.append("sortBy", sortCol);
                params.append("order", sortDir);
            }

            const url = `${backendUrl}/Owner/Report/GetAssetValuationReport/${ownerId}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                const rows = Array.isArray(data.rows) ? data.rows : (Array.isArray(data.assets) ? data.assets : (Array.isArray(data) ? data : []));
                const result = {
                    assets: rows,
                    summary: data.summary || {}
                };
                setCurrencyDetails(data.currencyDetails || {});
                setReportData(result);
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : rows.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : Math.ceil((data.totalRecords || rows.length) / pageSize) || 1);
                if (onDataLoaded) onDataLoaded(result);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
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
        if (ownerId && token) {
            fetchReport();
        }
    }, [ownerId, token, selectedBranch, categoryFilter, statusFilter, currentPage, pageSize, debouncedSearch, sortCol, sortDir]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, categoryFilter, statusFilter, debouncedSearch]);

    const formatAmount = (val, row) => {
        const currencyContext = row ? {
            ...row,
            currencysymbol: row.originalcurrencysymbol || row.currencysymbol || row.currencySymbol || activeBranch?.currencysymbol || "",
            currencyposition: row.originalcurrencyposition || row.currencyposition || activeBranch?.currencyposition || "before",
            decimal: row.originaldecimal !== undefined ? row.originaldecimal : (row.decimal !== undefined ? row.decimal : (activeBranch?.decimal !== undefined ? activeBranch.decimal : 2)),
            thousandseparator: row.originalthousandseparator || row.thousandseparator || activeBranch?.thousandseparator || ",",
            decimalseparator: row.originaldecimalseparator || row.decimalseparator || activeBranch?.decimalseparator || "."
        } : (activeBranch || currencyDetails || (Array.isArray(branches) && branches[0]) || {});
        if (!row) {
            return formatCurrencyFromDetails(val ?? 0, currencyContext, { requireDetails: false });
        }
        return formatCurrencyFromDetails(val, currencyContext, reportTableCurrencyOptions);
    };

    const handleSort = (col) => {
        if (sortCol === col) {
            setSortDir(d => d === "asc" ? "desc" : "asc");
        } else {
            setSortCol(col);
            setSortDir("asc");
        }
        setCurrentPage(1);
    };

    const renderSortIcon = (col) => {
        if (sortCol !== col) return <UnfoldMore fontSize="small" />;
        return sortDir === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const getStatusBadge = (status) => {
        const statusMap = {
            in_use: { label: translations.inuse, cls: "in_use" },
            in_storage: { label: translations.instorage, cls: "in_storage" },
            under_maintenance: { label: translations.undermaintenance, cls: "under_maintenance" },
            under_repair: { label: translations.underrepair, cls: "under_repair" },
            in_transit: { label: translations.intransit, cls: "in_transit" },
            damaged: { label: translations.damaged, cls: "damaged" },
            disposed: { label: translations.disposed, cls: "disposed" }
        };
        const s = statusMap[status] || { label: (status ? String(status).replace(/_/g, " ") : "—"), cls: status || "" };
        return <span className={`badge-status ${s.cls}`}>{s.label}</span>;
    };

    const formattedTotalValuation = useMemo(() => {
        if (Array.isArray(reportData.summary?.valuationByCurrency) && reportData.summary.valuationByCurrency.length > 0) {
            return reportData.summary.valuationByCurrency.map(v => formatCurrencyFromDetails(v.total, v, reportTableCurrencyOptions)).join(" | ");
        }

        const rows = (reportData.assets && reportData.assets.length > 0) ? reportData.assets : [];
        if (rows.length === 0) {
            return formatAmount(reportData.summary?.totalValuation || 0);
        }

        const totalsByCurrency = rows.reduce((acc, row) => {
            const sym = row.originalcurrencysymbol || row.currencysymbol || activeBranch?.currencysymbol || "";
            const key = sym || row.originalcurrency || row.currency || "default";
            if (!acc[key]) {
                acc[key] = {
                    total: 0,
                    context: {
                        ...activeBranch,
                        ...row,
                        currencysymbol: sym,
                        currencyposition: row.originalcurrencyposition || row.currencyposition || activeBranch?.currencyposition || "before",
                        decimal: row.originaldecimal !== undefined ? row.originaldecimal : (row.decimal !== undefined ? row.decimal : (activeBranch?.decimal !== undefined ? activeBranch.decimal : 2)),
                        thousandseparator: row.originalthousandseparator || row.thousandseparator || activeBranch?.thousandseparator || ",",
                        decimalseparator: row.originaldecimalseparator || row.decimalseparator || activeBranch?.decimalseparator || "."
                    }
                };
            }
            acc[key].total += Number(row.purchasecost) || 0;
            return acc;
        }, {});

        const entries = Object.values(totalsByCurrency);
        if (entries.length === 0) {
            return formatAmount(0);
        }
        return entries.map(e => formatCurrencyFromDetails(e.total, e.context, reportTableCurrencyOptions)).join(" | ");
    }, [reportData.summary?.valuationByCurrency, reportData.summary?.totalValuation, reportData.assets, activeBranch, reportTableCurrencyOptions]);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalassets}</span>
                        <span className="kpi-value">{reportData.summary?.totalAssets || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <InventoryIcon />
                    </div>
                </div>

                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalassetvaluation}</span>
                        <span className="kpi-value">{formattedTotalValuation}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.inuseassets}</span>
                        <span className="kpi-value">{reportData.summary?.inUseCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.undermaintenanceassets}</span>
                        <span className="kpi-value">{reportData.summary?.maintenanceCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <BuildIcon />
                    </div>
                </div>
            </div>

            {/* Report Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="assetreporttable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSort("assetname")}>
                                    {translations.asset} {renderSortIcon("assetname")}
                                </th>
                                <th onClick={() => handleSort("assetcode")}>
                                    {translations.assetcode} {renderSortIcon("assetcode")}
                                </th>
                                <th onClick={() => handleSort("serialnumber")}>
                                    {translations.serialnumber} {renderSortIcon("serialnumber")}
                                </th>
                                <th onClick={() => handleSort("category")}>
                                    {translations.category} {renderSortIcon("category")}
                                </th>
                                <th onClick={() => handleSort("location")}>
                                    {translations.location} {renderSortIcon("location")}
                                </th>
                                <th onClick={() => handleSort("purchasecost")}>
                                    {translations.purchasecost} {renderSortIcon("purchasecost")}
                                </th>
                                <th onClick={() => handleSort("purchasedate")}>
                                    {translations.purchasedate} {renderSortIcon("purchasedate")}
                                </th>
                                <th onClick={() => handleSort("status")}>
                                    {translations.status} {renderSortIcon("status")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportData.assets.length > 0 ? (
                                reportData.assets.map((row) => (
                                    <tr key={row._id }>
                                        <td
                                            className="tdclick font-semibold"
                                            onClick={() => navigate(`/Asset/AssetOverview/${row._id}`)}
                                        >
                                            <Tooltip title={translations.viewdetails} arrow>
                                                <span>{row.assetname}</span>
                                            </Tooltip>
                                        </td>
                                        <td>{row.assetcode || "—"}</td>
                                        <td>{row.serialnumber || "—"}</td>
                                        <td>{row.category || row.categoryname || "—"}</td>
                                        <td>{row.location || "—"}</td>
                                        <td className="font-semibold">
                                            {formatAmount(row.purchasecost, row)}
                                            {row.originalbranchname && row.branchname && row.originalbranchname !== row.branchname && (
                                                <span className="original-branch-tag">
                                                    ({row.originalbranchname})
                                                </span>
                                            )}
                                        </td>
                                        <td>{row.purchasedate ? new Date(row.purchasedate).toLocaleDateString() : "—"}</td>
                                        <td>{getStatusBadge(row.status)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={8}>{translations.norecordsfound}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Pagination */}
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(newSize) => {
                    setPageSize(newSize);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetAssetValuationreport;