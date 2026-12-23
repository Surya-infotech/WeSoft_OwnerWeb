import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import useDebounce from "../../../Hooks/useDebounce";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import Tooltip from "@mui/material/Tooltip";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from "../../../Pages/Custom/Pagination";
import WarningModal from "../../../Pages/Custom/WarningModal";
import ViewButton from "../../../Pages/Custom/ViewButton";
import TransferDetailModal from "../../Asset/Transfers/TransferDetailModal";
import "../../../Scss/Report/AssetReport/assetreport.scss";
import "../../../Scss/Asset/Transfers/gettransfer.scss";

const GetAssetTransferreport = ({
    searchValue = "",
    selectedBranch,
    selectedFiscalYear,
    statusFilter = "all",
    onDataLoaded
}) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [reportData, setReportData] = useState({ transfers: [], summary: {} });
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortCol, setSortCol] = useState("transferdate");
    const [sortDir, setSortDir] = useState("desc");
    const [viewTransferModalOpen, setViewTransferModalOpen] = useState(false);
    const [selectedTransferForView, setSelectedTransferForView] = useState(null);

    const fetchReport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch || !selectedFiscalYear) {
            setReportData({ transfers: [], summary: {} });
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
            if (statusFilter && statusFilter !== "all") params.append("status", statusFilter);
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (sortCol) {
                params.append("sortBy", sortCol);
                params.append("order", sortDir);
            }

            const url = `${backendUrl}/Owner/Report/GetAssetTransferReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                const rows = Array.isArray(data.rows) ? data.rows : (Array.isArray(data.transfers) ? data.transfers : (Array.isArray(data) ? data : []));
                const result = {
                    transfers: rows,
                    summary: data.summary || {}
                };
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
    }, [ownerId, token, selectedBranch, selectedFiscalYear, statusFilter, currentPage, pageSize, debouncedSearch, sortCol, sortDir]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, statusFilter, debouncedSearch]);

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
        setSelectedTransferForView(row);
        setViewTransferModalOpen(true);
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totaltransfers}</span>
                        <span className="kpi-value">{reportData.summary?.totalTransfers || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <SwapHorizIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.dispatched}</span>
                        <span className="kpi-value">{reportData.summary?.dispatchedCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <LocalShippingIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.received}</span>
                        <span className="kpi-value">{reportData.summary?.receivedCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cancelled}</span>
                        <span className="kpi-value">{reportData.summary?.cancelledCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CancelOutlinedIcon />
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
                                <th onClick={() => handleSort("frombranchname")}>
                                    {translations.frombranch} {renderSortIcon("frombranchname")}
                                </th>
                                <th onClick={() => handleSort("tobranchname")}>
                                    {translations.tobranch} {renderSortIcon("tobranchname")}
                                </th>
                                <th onClick={() => handleSort("transferdate")}>
                                    {translations.transferdate} {renderSortIcon("transferdate")}
                                </th>
                                <th onClick={() => handleSort("receiveddate")}>
                                    {translations.receiveddate} {renderSortIcon("receiveddate")}
                                </th>
                                <th onClick={() => handleSort("reason")}>
                                    {translations.reason} {renderSortIcon("reason")}
                                </th>
                                <th onClick={() => handleSort("status")}>
                                    {translations.status} {renderSortIcon("status")}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportData.transfers.length > 0 ? (
                                reportData.transfers.map((row) => (
                                    <tr key={row._id || row.transferid}>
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
                                        <td>{row.frombranchname || "—"}</td>
                                        <td>{row.tobranchname || "—"}</td>
                                        <td>{row.transferdate || "—"}</td>
                                        <td>{row.receiveddate || "—"}</td>
                                        <td>{row.reason || "—"}</td>
                                        <td>
                                            <span className={`badge-condition ${row.status === 'received' ? 'new' : (row.status === 'cancelled' ? 'damaged' : 'fair')}`}>
                                                {row.status || "dispatched"}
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

            {/* Transfer Detail Modal */}
            {viewTransferModalOpen && (
                <TransferDetailModal
                    open={viewTransferModalOpen}
                    onClose={() => {
                        setViewTransferModalOpen(false);
                        setSelectedTransferForView(null);
                    }}
                    transfer={selectedTransferForView}
                />
            )}
        </>
    );
};

export default GetAssetTransferreport;
