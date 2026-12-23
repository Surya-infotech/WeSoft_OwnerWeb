import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import useDebounce from "../../../Hooks/useDebounce";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CalculateIcon from "@mui/icons-material/Calculate";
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
import ViewButton from "../../../Pages/Custom/ViewButton";
import MaintenanceDetailModal from "../../Asset/Maintenance/MaintenanceDetailModal";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import "../../../Scss/Report/AssetReport/assetreport.scss";
import "../../../Scss/Asset/Maintenance/getmaintenance.scss";

const GetAssetMaintenancereport = ({
    searchValue = "",
    selectedBranch,
    selectedFiscalYear,
    serviceTypeFilter = "all",
    onDataLoaded
}) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { branches } = useBranchFiscal();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [reportData, setReportData] = useState({ logs: [], summary: {} });
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortCol, setSortCol] = useState("servicedate");
    const [sortDir, setSortDir] = useState("desc");
    const [viewLogModalOpen, setViewLogModalOpen] = useState(false);
    const [selectedLogForView, setSelectedLogForView] = useState(null);

    const activeBranch = useMemo(() => {
        if (!Array.isArray(branches) || !selectedBranch) return null;
        return branches.find(b => String(b.branchid || b._id) === String(selectedBranch)) || null;
    }, [branches, selectedBranch]);

    const fetchReport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch || !selectedFiscalYear) {
            setReportData({ logs: [], summary: {} });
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
            if (serviceTypeFilter && serviceTypeFilter !== "all") params.append("serviceType", serviceTypeFilter);
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (sortCol) {
                params.append("sortBy", sortCol);
                params.append("order", sortDir);
            }

            const url = `${backendUrl}/Owner/Report/GetAssetMaintenanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                const rows = Array.isArray(data.rows) ? data.rows : (Array.isArray(data.logs) ? data.logs : (Array.isArray(data) ? data : []));
                const result = {
                    logs: rows,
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
    }, [ownerId, token, selectedBranch, selectedFiscalYear, serviceTypeFilter, currentPage, pageSize, debouncedSearch, sortCol, sortDir]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, serviceTypeFilter, debouncedSearch]);

    const formatAmount = (val, row) => {
        const currencyContext = (row && (row.currencysymbol || row.currencySymbol))
            ? row
            : (activeBranch || currencyDetails || (Array.isArray(branches) && branches[0]) || row || {});
        if (!row) {
            return formatCurrencyFromDetails(val ?? 0, currencyContext, { requireDetails: false });
        }
        return formatCurrencyFromDetails(val, currencyContext, reportTableCurrencyOptions);
    };

    const getServiceTypeLabel = (type) => {
        const map = {
            preventive: translations.preventive,
            repair: translations.repair,
            inspection: translations.inspection,
            upgrade: translations.upgrade
        };
        return map[type] || type || "-";
    };

    const statusTranslations = {
        in_use: translations.inuse,
        in_storage: translations.instorage,
        under_maintenance: translations.undermaintenance,
        in_transit: translations.intransit,
        damaged: translations.damaged,
        disposed: translations.disposed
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

    const handleViewClick = (row) => {
        setSelectedLogForView(row);
        setViewLogModalOpen(true);
    };

    const formattedTotalSpend = useMemo(() => {
        const rows = (reportData.logs && reportData.logs.length > 0) ? reportData.logs : [];
        if (rows.length === 0) {
            return formatAmount(reportData.summary?.totalCost || 0);
        }
        const totalsByCurrency = rows.reduce((acc, row) => {
            const sym = row.currencysymbol || activeBranch?.currencysymbol || "";
            const key = sym || row.currency || "default";
            if (!acc[key]) {
                acc[key] = {
                    total: 0,
                    context: {
                        ...activeBranch,
                        ...row,
                        currencysymbol: sym,
                        currencyposition: row.currencyposition || activeBranch?.currencyposition || "before",
                        decimal: row.decimal !== undefined ? row.decimal : (activeBranch?.decimal !== undefined ? activeBranch.decimal : 2),
                        thousandseparator: row.thousandseparator || activeBranch?.thousandseparator || ",",
                        decimalseparator: row.decimalseparator || activeBranch?.decimalseparator || "."
                    }
                };
            }
            acc[key].total += Number(row.servicecost) || 0;
            return acc;
        }, {});

        const entries = Object.values(totalsByCurrency);
        if (entries.length === 0) {
            return formatAmount(0);
        }
        return entries.map(e => formatCurrencyFromDetails(e.total, e.context, reportTableCurrencyOptions)).join(" | ");
    }, [reportData.logs, reportData.summary?.totalCost, activeBranch, reportTableCurrencyOptions]);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalmaintenancespend}</span>
                        <span className="kpi-value">{formattedTotalSpend}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.averageservicecost}</span>
                        <span className="kpi-value">{formatAmount(reportData.summary?.averageCost || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CalculateIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.upcomingmaintenance}</span>
                        <span className="kpi-value">{reportData.summary?.upcomingCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <EventRepeatIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.overduemaintenance}</span>
                        <span className="kpi-value">{reportData.summary?.overdueCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <WarningAmberIcon />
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
                                <th onClick={() => handleSort("servicetype")}>
                                    {translations.servicetype} {renderSortIcon("servicetype")}
                                </th>
                                <th onClick={() => handleSort("servicedate")}>
                                    {translations.servicedate} {renderSortIcon("servicedate")}
                                </th>
                                <th onClick={() => handleSort("vendorname")}>
                                    {translations.vendor} {renderSortIcon("vendorname")}
                                </th>
                                <th onClick={() => handleSort("servicecost")}>
                                    {translations.servicecost} {renderSortIcon("servicecost")}
                                </th>
                                <th onClick={() => handleSort("nextduedate")}>
                                    {translations.nextduedate} {renderSortIcon("nextduedate")}
                                </th>
                                <th onClick={() => handleSort("statusafterservice")}>
                                    {translations.statusafterservice} {renderSortIcon("statusafterservice")}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportData.logs.length > 0 ? (
                                reportData.logs.map((row) => (
                                    <tr key={row._id || row.maintenanceid}>
                                        <td
                                            className="tdclick font-semibold"
                                            onClick={() => {
                                                const targetId = row.asset_id || row.assetid;
                                                if (targetId) {
                                                    navigate(`/Asset/AssetOverview/${targetId}`);
                                                }
                                            }}
                                        >
                                            <Tooltip title={translations.viewdetails} arrow>
                                                <span>{row.assetname || "—"}</span>
                                            </Tooltip>
                                        </td>
                                        <td>{getServiceTypeLabel(row.servicetype)}</td>
                                        <td>{row.servicedate || "—"}</td>
                                        <td>{row.vendorname || row.technicianname || "—"}</td>
                                        <td className="font-semibold">{formatAmount(row.servicecost, row)}</td>
                                        <td>
                                            {row.nextduedate ? (
                                                <span className={new Date(row.nextduedate) < new Date() ? "text-danger-color font-semibold" : ""}>
                                                    {row.nextduedate}
                                                </span>
                                            ) : "—"}
                                        </td>
                                        <td>
                                            <span className={`badge-status ${row.statusafterservice || 'in_use'}`}>
                                                {statusTranslations[row.statusafterservice] || row.statusafterservice || "—"}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <ViewButton onClick={() => handleViewClick(row)} />
                                            </div>
                                        </td>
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

            {viewLogModalOpen && (
                <MaintenanceDetailModal
                    open={viewLogModalOpen}
                    onClose={() => {
                        setViewLogModalOpen(false);
                        setSelectedLogForView(null);
                    }}
                    log={selectedLogForView}
                    formatCost={formatAmount}
                />
            )}
        </>
    );
};

export default GetAssetMaintenancereport;
