import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { IconButton, Tooltip } from "@mui/material";
import ExportButton from "../../../Pages/Custom/ExportButton";
import SearchInput from "../../../Pages/Custom/SearchInput";
import Pagination from "../../../Pages/Custom/Pagination";
import TableSkeleton from "../../../Pages/Custom/TableSkeleton";
import DeleteModal from "../../../Pages/Custom/DeleteModal";
import ViewButton from "../../../Pages/Custom/ViewButton";
import Dropdown from "../../Dropdown/Dropdown";
import useDebounce from "../../../Hooks/useDebounce";
import { useLanguage } from "../../../Context/useLanguage";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import { exportTableData } from "../../../utils/exportTableData";
import { formatDisplayPhone } from "../../../utils/formatPhone";
import IssueGiftCardModal from "./IssueGiftCardModal";
import "../../../Scss/Marketing/GiftCards/getgiftcards.scss";

const IssuedCardsTab = ({
    selectedBusinessId,
    branches = [],
    setting = null,
    currencyDetails = {},
    canAddCard = false,
    canEditCard = false,
    canExportCard = false,
    canViewReport = false,
    onOpenReport,
    ownerId,
    token,
    backendUrl,
    onAlert,
    onWarning,
    onUnauthorized,
}) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedSearch = useDebounce(searchQuery, 350);
    const [statusFilter, setStatusFilter] = useState("all");
    const [branchFilter, setBranchFilter] = useState(() =>
        branches[0]?.branchid != null ? String(branches[0].branchid) : ""
    );
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState("createdAt");
    const [sortDirection, setSortDirection] = useState("desc");
    const [exportLoading, setExportLoading] = useState(false);

    const [loading, setLoading] = useState(true);
    const [cards, setCards] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [stats, setStats] = useState({});
    const [statsByCurrency, setStatsByCurrency] = useState([]);
    const [resolvedCurrency, setResolvedCurrency] = useState(currencyDetails);

    const [issueModalOpen, setIssueModalOpen] = useState(false);
    const [cancelTarget, setCancelTarget] = useState(null);
    const [statusUpdating, setStatusUpdating] = useState(false);

    useEffect(() => {
        if (!Array.isArray(branches) || branches.length === 0) {
            setBranchFilter("");
            return;
        }
        setBranchFilter((prev) =>
            prev && branches.some((b) => String(b.branchid) === String(prev))
                ? String(prev)
                : String(branches[0].branchid)
        );
    }, [branches, selectedBusinessId]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, statusFilter, branchFilter, selectedBusinessId]);

    const fetchCards = useCallback(async (signal) => {
        const effectiveBranchId = branchFilter || (branches[0]?.branchid != null ? String(branches[0].branchid) : "");
        if (!selectedBusinessId || !ownerId || (branches.length > 0 && !effectiveBranchId)) return;
        setLoading(true);
        try {
            const params = new URLSearchParams({
                businessId: String(selectedBusinessId),
                ...(effectiveBranchId ? { branchId: String(effectiveBranchId) } : {}),
                status: String(statusFilter || "all"),
                search: debouncedSearch || "",
                page: String(currentPage),
                limit: String(pageSize),
            });
            const res = await fetch(`${backendUrl}/Owner/Marketing/GetGiftCards/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                signal,
            });
            const data = await res.json().catch(() => ({}));
            if (signal?.aborted) return;
            if (onUnauthorized && onUnauthorized(data)) return;
            if (!res.ok) {
                onWarning?.(data.message || translations.servererror);
                return;
            }
            setCards(Array.isArray(data.cards) ? data.cards : []);
            setTotalRecords(Number(data.totalRecords || 0));
            setTotalPages(Number(data.totalPages || 1));
            setStats(data.stats || {});
            setStatsByCurrency(Array.isArray(data.statsByCurrency) ? data.statsByCurrency : []);
            if (data.currencyDetails) setResolvedCurrency(data.currencyDetails);
        } catch (err) {
            if (err?.name !== "AbortError") onWarning?.(translations.servererror);
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, [
        selectedBusinessId,
        ownerId,
        branchFilter,
        branches,
        statusFilter,
        debouncedSearch,
        currentPage,
        pageSize,
        backendUrl,
        token,
        onUnauthorized,
        onWarning,
        translations.servererror,
    ]);

    useEffect(() => {
        const controller = new AbortController();
        fetchCards(controller.signal);
        return () => controller.abort();
    }, [fetchCards]);

    const handleCardStatusAction = async (card, action) => {
        if (!card?.giftCardId) return;
        setStatusUpdating(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Marketing/UpdateGiftCardStatus/${ownerId}/${card.giftCardId}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({ action }),
            });
            const data = await res.json().catch(() => ({}));
            if (onUnauthorized && onUnauthorized(data)) return;
            if (!res.ok) {
                onWarning?.(data.message || translations.servererror);
                return;
            }
            onAlert?.(data.message || translations.updatedsuccessfully);
            setCancelTarget(null);
            fetchCards();
        } catch {
            onWarning?.(translations.servererror);
        } finally {
            setStatusUpdating(false);
        }
    };

    const selectedBranchObj = useMemo(
        () => branches.find((b) => String(b.branchid) === String(branchFilter)) || null,
        [branches, branchFilter]
    );
    const activeCurrency = selectedBranchObj || resolvedCurrency || currencyDetails;

    const fmt = useCallback(
        (val, currOverride = null) => formatCurrencyFromDetails(val || 0, currOverride || activeCurrency),
        [activeCurrency]
    );

    const formatKpiMoney = useCallback(
        (field) => {
            if (Array.isArray(statsByCurrency) && statsByCurrency.length > 0) {
                return statsByCurrency
                    .map((entry) =>
                        formatCurrencyFromDetails(
                            entry[field] || 0,
                            entry.currencyDetails || activeCurrency
                        )
                    )
                    .join(" | ");
            }
            return fmt(stats[field] || 0);
        },
        [statsByCurrency, stats, activeCurrency, fmt]
    );

    const resolveCardCurrencyDetails = useCallback((card) => {
        if (!card) return resolvedCurrency || currencyDetails;
        const cardCurr = String(card.currency || "").trim().toUpperCase();
        const byBranch = card.issuedBranchId != null
            ? branches.find((b) => Number(b.branchid) === Number(card.issuedBranchId))
            : null;
        if (byBranch && (!cardCurr || String(byBranch.currency || "").toUpperCase() === cardCurr)) {
            return byBranch;
        }
        const byCurr = cardCurr
            ? branches.find((b) => String(b.currency || "").trim().toUpperCase() === cardCurr)
            : null;
        return byCurr || resolvedCurrency || currencyDetails;
    }, [branches, resolvedCurrency, currencyDetails]);

    const getStatusLabel = useCallback((status) => {
        const s = String(status || "").toLowerCase();
        if (s === "active") return translations.active;
        if (s === "frozen") return translations.gcfrozen;
        if (s === "depleted") return translations.gcdepleted;
        if (s === "expired") return translations.expired;
        if (s === "cancelled") return translations.cancelled;
        return status || "-";
    }, [translations]);

    const handleSort = (column) => {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortColumn(column);
            setSortDirection("asc");
        }
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const sortedCards = useMemo(() => {
        const list = [...cards];
        list.sort((a, b) => {
            if (sortColumn === "initialAmount" || sortColumn === "currentBalance") {
                const nA = Number(a[sortColumn] || 0);
                const nB = Number(b[sortColumn] || 0);
                return sortDirection === "asc" ? nA - nB : nB - nA;
            }
            const valA = String(a[sortColumn] || "").toLowerCase();
            const valB = String(b[sortColumn] || "").toLowerCase();
            if (valA < valB) return sortDirection === "asc" ? -1 : 1;
            if (valA > valB) return sortDirection === "asc" ? 1 : -1;
            return 0;
        });
        return list;
    }, [cards, sortColumn, sortDirection]);

    const handleExport = async (format) => {
        if (!selectedBusinessId || !ownerId) return;
        setExportLoading(true);
        try {
            const effectiveBranchId = branchFilter || (branches[0]?.branchid != null ? String(branches[0].branchid) : "");
            const params = new URLSearchParams({
                businessId: String(selectedBusinessId),
                ...(effectiveBranchId ? { branchId: String(effectiveBranchId) } : {}),
                status: String(statusFilter || "all"),
                search: debouncedSearch || "",
                page: "1",
                limit: "1000",
            });
            const res = await fetch(`${backendUrl}/Owner/Marketing/GetGiftCards/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
            });
            const data = await res.json().catch(() => ({}));
            if (onUnauthorized && onUnauthorized(data)) return;
            if (!res.ok) {
                onWarning?.(data.message || translations.servererror);
                return;
            }
            const rows = Array.isArray(data.cards) ? data.cards : [];
            if (rows.length === 0) {
                onWarning?.(translations.norecordsfound);
                return;
            }
            exportTableData({
                format,
                title: translations.gcissuedcards,
                filename: "issued_gift_cards",
                headers: [
                    translations.gccardcode,
                    translations.customer,
                    translations.branch,
                    translations.gcinitialamount,
                    translations.currentbalance,
                    translations.status,
                    translations.expirydate,
                ],
                rows: rows.map((c) => {
                    const cardCurrDetails = resolveCardCurrencyDetails(c);
                    return [
                        c.maskedCode || "",
                        c.purchaserName || "-",
                        c.issuedBranchName || "-",
                        fmt(c.initialAmount, cardCurrDetails),
                        fmt(c.currentBalance, cardCurrDetails),
                        getStatusLabel(c.status),
                        c.expiresAtFormatted || (c.expiresAt ? moment(c.expiresAt).format("DD/MM/YYYY") : translations.gcneverexpires),
                    ];
                }),
            });
        } catch {
            onWarning?.(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <>
            <div className="giftcards-header">
                <div className="search-filter-wrapper">
                    <SearchInput
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={translations.searchPlaceholder}
                    />
                    <div className="report-filter-bar">
                        <div className="filter-dropdown-wrapper">
                            <Dropdown
                                options={[
                                    { label: translations.allstatus, value: "all" },
                                    { label: translations.active, value: "active" },
                                    { label: translations.gcfrozen, value: "frozen" },
                                    { label: translations.gcdepleted, value: "depleted" },
                                    { label: translations.expired, value: "expired" },
                                    { label: translations.cancelled, value: "cancelled" },
                                ]}
                                selectedValue={statusFilter}
                                onValueChange={(val) => setStatusFilter(val || "all")}
                                labelKey="label"
                                valueKey="value"
                                showSearch={false}
                            />
                        </div>
                        {branches.length > 0 && (
                            <div className="filter-dropdown-wrapper">
                                <Dropdown
                                    options={branches.map((b) => ({ label: b.branchname, value: String(b.branchid) }))}
                                    selectedValue={String(branchFilter || (branches[0]?.branchid != null ? branches[0].branchid : ""))}
                                    onValueChange={(val) => {
                                        if (val) setBranchFilter(String(val));
                                    }}
                                    labelKey="label"
                                    valueKey="value"
                                />
                            </div>
                        )}
                        {canViewReport && onOpenReport && (
                            <Tooltip title={translations.gcliabilityreport} arrow>
                                <IconButton
                                    className="mw-report-btn"
                                    aria-label={translations.gcliabilityreport}
                                    onClick={onOpenReport}
                                >
                                    <AssessmentOutlinedIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                    </div>
                </div>

                <div className="mw-header-actions">
                    {canAddCard && (
                        <button
                            type="button"
                            className="add-new-btn"
                            onClick={() => setIssueModalOpen(true)}
                        >
                            {translations.gcissuecard}
                        </button>
                    )}
                    {canExportCard && (
                        <ExportButton onExport={handleExport} disabled={exportLoading} />
                    )}
                </div>
            </div>

            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalcards}</span>
                        <span className="kpi-value">{stats.totalCards || 0}</span>
                        <span className="kpi-sub">{translations.active}: {stats.activeCount || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CardGiftcardIcon />
                    </div>
                </div>
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gcdeferredliability}</span>
                        <span className="kpi-value">{formatKpiMoney("activeLiability")}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletOutlinedIcon />
                    </div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalissued}</span>
                        <span className="kpi-value">{formatKpiMoney("totalIssuedValue")}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>
                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalredeemed}</span>
                        <span className="kpi-value">{formatKpiMoney("totalRedeemedValue")}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleOutlineIcon />
                    </div>
                </div>
            </div>

            {loading ? (
                <TableSkeleton rows={6} columns={8} />
            ) : (
                <>
                    <div className="tablediv">
                        <table className="giftcardtable">
                            <thead>
                                <tr>
                                    <th onClick={() => handleSort("maskedCode")}>
                                        {translations.gccardcode} {renderSortIcon("maskedCode")}
                                    </th>
                                    <th onClick={() => handleSort("purchaserName")}>
                                        {translations.customer} {renderSortIcon("purchaserName")}
                                    </th>
                                    <th onClick={() => handleSort("issuedBranchName")}>
                                        {translations.branch} {renderSortIcon("issuedBranchName")}
                                    </th>
                                    <th onClick={() => handleSort("initialAmount")}>
                                        {translations.gcinitialamount} {renderSortIcon("initialAmount")}
                                    </th>
                                    <th onClick={() => handleSort("currentBalance")}>
                                        {translations.currentbalance} {renderSortIcon("currentBalance")}
                                    </th>
                                    <th onClick={() => handleSort("status")}>
                                        {translations.status} {renderSortIcon("status")}
                                    </th>
                                    <th onClick={() => handleSort("expiresAt")}>
                                        {translations.expirydate} {renderSortIcon("expiresAt")}
                                    </th>
                                    <th>{translations.actions}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedCards.length === 0 ? (
                                    <tr>
                                        <td colSpan={8}>{translations.norecordsfound}</td>
                                    </tr>
                                ) : (
                                    sortedCards.map((card) => (
                                        <tr key={card._id || card.giftCardId}>
                                            <td>
                                                <span className="gc-code-pill">{card.maskedCode}</span>
                                            </td>
                                            <td>
                                                <div className="font-semibold">{card.purchaserName || "-"}</div>
                                                {card.purchaserPhone ? (
                                                    <div className="mw-phone-sub">
                                                        {formatDisplayPhone(card.purchaserPhone)}
                                                    </div>
                                                ) : null}
                                            </td>
                                            <td>{card.issuedBranchName || "-"}</td>
                                            <td>{fmt(card.initialAmount, resolveCardCurrencyDetails(card))}</td>
                                            <td className="font-bold">{fmt(card.currentBalance, resolveCardCurrencyDetails(card))}</td>
                                            <td>
                                                <span className={`mw-badge ${card.status}`}>
                                                    {getStatusLabel(card.status)}
                                                </span>
                                            </td>
                                            <td>{card.expiresAtFormatted || (card.expiresAt ? moment(card.expiresAt).format("DD/MM/YYYY") : translations.gcneverexpires)}</td>
                                            <td>
                                                <div className="table-action-btns">
                                                    <ViewButton
                                                        tooltipTitle={translations.gccardledger}
                                                        onClick={() => {
                                                            const targetId = card?._id || card?.giftCardId;
                                                            if (!targetId) return;
                                                            navigate(`/Marketing/GiftCardLedger/${encodeURIComponent(targetId)}`, {
                                                                state: { card, businessId: selectedBusinessId },
                                                            });
                                                        }}
                                                    />
                                                    {canEditCard && card.status === "active" && (
                                                        <Tooltip title={translations.gcfreeze} arrow>
                                                            <IconButton
                                                                size="small"
                                                                className="edit-icon"
                                                                disabled={statusUpdating}
                                                                onClick={() => handleCardStatusAction(card, "freeze")}
                                                            >
                                                                <AcUnitIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    {canEditCard && card.status === "frozen" && (
                                                        <Tooltip title={translations.gcunfreeze} arrow>
                                                            <IconButton
                                                                size="small"
                                                                className="edit-icon"
                                                                disabled={statusUpdating}
                                                                onClick={() => handleCardStatusAction(card, "unfreeze")}
                                                            >
                                                                <LockOpenIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    {canEditCard && !["cancelled", "expired"].includes(card.status) && (
                                                        <Tooltip title={translations.gccancelcard} arrow>
                                                            <IconButton
                                                                size="small"
                                                                className="delete-icon"
                                                                disabled={statusUpdating}
                                                                onClick={() => setCancelTarget(card)}
                                                            >
                                                                <CancelOutlinedIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                        pageSizeOptions={[10, 15, 20, 50]}
                        selectedPageSize={pageSize}
                        onPageSizeChange={(newSize) => {
                            setPageSize(newSize);
                            setCurrentPage(1);
                        }}
                        totalRecords={totalRecords}
                    />
                </>
            )}

            <IssueGiftCardModal
                open={issueModalOpen}
                selectedBusinessId={selectedBusinessId}
                branches={branches}
                defaultBranchId={branchFilter}
                presetAmounts={setting?.presetAmounts || [25, 50, 100, 200]}
                allowCustomAmount={setting?.allowCustomAmount !== false}
                minCustomAmount={setting?.minCustomAmount ?? 10}
                maxCustomAmount={setting?.maxCustomAmount ?? 1000}
                currencyConfigs={setting?.currencyConfigs || []}
                currencyDetails={activeCurrency}
                ownerId={ownerId}
                token={token}
                backendUrl={backendUrl}
                onClose={() => {
                    setIssueModalOpen(false);
                    fetchCards();
                }}
                onSuccess={(msg, shouldClose) => {
                    onAlert?.(msg);
                    if (shouldClose) {
                        setIssueModalOpen(false);
                    }
                    fetchCards();
                }}
                onWarning={onWarning}
                onUnauthorized={onUnauthorized}
            />

            <DeleteModal
                open={Boolean(cancelTarget)}
                onClose={() => setCancelTarget(null)}
                onDelete={() => handleCardStatusAction(cancelTarget, "cancel")}
                name={cancelTarget?.maskedCode || ""}
                headingname={translations.gccancelcard}
                customMessage={`${translations.gccancelcardconfirm} ${cancelTarget?.maskedCode || ""}?`}
                isLoading={statusUpdating}
                confirmText={translations.gccancelcard}
            />
        </>
    );
};

export default IssuedCardsTab;
