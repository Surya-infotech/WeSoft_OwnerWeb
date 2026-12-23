import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import PeopleIcon from "@mui/icons-material/People";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { IconButton, Tooltip } from "@mui/material";
import ExportButton from "../../../Pages/Custom/ExportButton";
import SearchInput from "../../../Pages/Custom/SearchInput";
import Pagination from "../../../Pages/Custom/Pagination";
import TableSkeleton from "../../../Pages/Custom/TableSkeleton";
import ViewButton from "../../../Pages/Custom/ViewButton";
import Dropdown from "../../Dropdown/Dropdown";
import useDebounce from "../../../Hooks/useDebounce";
import { useLanguage } from "../../../Context/useLanguage";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import { formatDisplayPhone } from "../../../utils/formatPhone";
import { exportTableData } from "../../../utils/exportTableData";
import "../../../Scss/Marketing/Cashback/getcashback.scss";

const CustomerWalletsTab = ({
    selectedBusinessId,
    hasMultipleCurrencies: propMultiCurr = false,
    availableCurrencies: propAvailCurrs = [],
    currencyDetails = {},
    canExportWallets = false,
    canViewReport = false,
    onOpenReport,
    ownerId,
    token,
    backendUrl,
    onWarning,
    onUnauthorized,
    onMetaLoaded,
}) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedSearch = useDebounce(searchQuery, 350);
    const [currencyFilter, setCurrencyFilter] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState("");
    const [sortDirection, setSortDirection] = useState("asc");

    const [loading, setLoading] = useState(true);
    const [accounts, setAccounts] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [stats, setStats] = useState({});
    const [statsByCurrency, setStatsByCurrency] = useState([]);
    const [resolvedCurrency, setResolvedCurrency] = useState(currencyDetails);
    const [hasMultipleCurrencies, setHasMultipleCurrencies] = useState(Boolean(propMultiCurr));
    const [availableCurrencies, setAvailableCurrencies] = useState(propAvailCurrs);

    const [exportLoading, setExportLoading] = useState(false);

    useEffect(() => {
        setCurrencyFilter("");
        setCurrentPage(1);
    }, [selectedBusinessId]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, currencyFilter]);

    const fetchAccounts = useCallback(async (signal) => {
        if (!selectedBusinessId || !ownerId) return;
        setLoading(true);
        try {
            const params = new URLSearchParams({
                businessId: String(selectedBusinessId),
                currency: currencyFilter || "default",
                search: debouncedSearch || "",
                page: String(currentPage),
                limit: String(pageSize),
            });
            const res = await fetch(`${backendUrl}/Owner/Marketing/GetWalletAccounts/${ownerId}?${params.toString()}`, {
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
            setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
            setTotalRecords(Number(data.totalRecords || 0));
            setTotalPages(Number(data.totalPages || 1));
            setStats(data.stats || {});
            setStatsByCurrency(Array.isArray(data.statsByCurrency) ? data.statsByCurrency : []);
            if (data.currencyDetails) setResolvedCurrency(data.currencyDetails);
            if (data.hasMultipleCurrencies !== undefined) setHasMultipleCurrencies(Boolean(data.hasMultipleCurrencies));
            if (Array.isArray(data.availableCurrencies)) setAvailableCurrencies(data.availableCurrencies);
            onMetaLoaded?.(data);
        } catch (err) {
            if (err?.name !== "AbortError") onWarning?.(translations.servererror);
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, [selectedBusinessId, currencyFilter, ownerId, debouncedSearch, currentPage, pageSize, backendUrl, token, onUnauthorized, onWarning, onMetaLoaded, translations.servererror]);

    useEffect(() => {
        const controller = new AbortController();
        fetchAccounts(controller.signal);
        return () => controller.abort();
    }, [fetchAccounts]);

    const selectedCurrencyCode = useMemo(() => {
        if (currencyFilter && availableCurrencies.some((c) => String(c.currency || "").toUpperCase() === String(currencyFilter).toUpperCase())) {
            return String(currencyFilter).toUpperCase();
        }
        return availableCurrencies[0]?.currency ? String(availableCurrencies[0].currency).toUpperCase() : "";
    }, [currencyFilter, availableCurrencies]);

    const activeFilterCurrencyObj = useMemo(() => {
        if (!selectedCurrencyCode) return resolvedCurrency || currencyDetails;
        return (
            availableCurrencies.find(
                (c) => String(c.currency || "").toUpperCase() === selectedCurrencyCode
            ) || resolvedCurrency || currencyDetails
        );
    }, [selectedCurrencyCode, availableCurrencies, resolvedCurrency, currencyDetails]);

    const fmt = (val, rowCurrDetails = null) =>
        formatCurrencyFromDetails(val || 0, rowCurrDetails || activeFilterCurrencyObj);

    const formatKpiMoney = (field) => {
        if (Array.isArray(statsByCurrency) && statsByCurrency.length > 0) {
            return statsByCurrency
                .map((entry) =>
                    formatCurrencyFromDetails(
                        entry[field] || 0,
                        entry.currencyDetails || activeFilterCurrencyObj
                    )
                )
                .join(" | ");
        }
        return fmt(stats[field] || 0);
    };

    const handleSort = (column) => {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortColumn(column);
            setSortDirection("asc");
        }
    };

    const renderSortIcon = (column) => {
        if (sortColumn === column) {
            return sortDirection === "asc"
                ? <ArrowUpward fontSize="small" />
                : <ArrowDownward fontSize="small" />;
        }
        return <UnfoldMore fontSize="small" />;
    };

    const sortedAccounts = useMemo(() => {
        if (!sortColumn) return accounts;
        return [...accounts].sort((a, b) => {
            const av = a[sortColumn];
            const bv = b[sortColumn];
            if (typeof av === "number" || typeof bv === "number") {
                return sortDirection === "asc" ? (Number(av || 0) - Number(bv || 0)) : (Number(bv || 0) - Number(av || 0));
            }
            return sortDirection === "asc"
                ? String(av || "").localeCompare(String(bv || ""))
                : String(bv || "").localeCompare(String(av || ""));
        });
    }, [accounts, sortColumn, sortDirection]);

    const handleExport = async (format) => {
        if (!selectedBusinessId || !ownerId) return;
        setExportLoading(true);
        try {
            const params = new URLSearchParams({
                businessId: String(selectedBusinessId),
                currency: selectedCurrencyCode || "default",
                search: debouncedSearch || "",
                page: "1",
                limit: "1000",
            });
            const res = await fetch(`${backendUrl}/Owner/Marketing/GetWalletAccounts/${ownerId}?${params.toString()}`, {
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
            const rows = Array.isArray(data.accounts) ? data.accounts : [];
            if (rows.length === 0) {
                onWarning?.(translations.norecordsfound);
                return;
            }
            const headers = [
                translations.customer,
                translations.phone,
                translations.walletbalance,
                translations.cbtotalearned,
                translations.gctotalredeemed,
                translations.expired,
            ];
            exportTableData({
                format,
                title: translations.cbcustomerwallets || translations.cashback,
                filename: "customer_wallets",
                headers,
                rows: rows.map((acc) => {
                    const rowCurr = acc.currencyDetails || resolvedCurrency || currencyDetails;
                    return [
                        acc.customername || "-",
                        formatDisplayPhone(acc.customerphone),
                        fmt(acc.availableBalance, rowCurr),
                        fmt(acc.lifetimeCashbackEarned, rowCurr),
                        fmt(acc.lifetimeRedeemed, rowCurr),
                        fmt(acc.lifetimeExpired, rowCurr),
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
            <div className="cashback-header">
                <div className="search-filter-wrapper">
                    <SearchInput
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={translations.searchPlaceholder}
                    />
                    {(hasMultipleCurrencies && availableCurrencies.length > 1 || (canViewReport && onOpenReport)) && (
                        <div className="report-filter-bar">
                            {hasMultipleCurrencies && availableCurrencies.length > 1 && (
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={availableCurrencies.map((c) => ({
                                            label: `${c.currency}${c.currencysymbol ? ` (${c.currencysymbol})` : ""}`,
                                            value: String(c.currency || "").toUpperCase(),
                                        }))}
                                        selectedValue={selectedCurrencyCode}
                                        onValueChange={(val) => setCurrencyFilter(val || (availableCurrencies[0]?.currency ? String(availableCurrencies[0].currency).toUpperCase() : ""))}
                                        labelKey="label"
                                        valueKey="value"
                                        showSearch={false}
                                    />
                                </div>
                            )}
                            {canViewReport && onOpenReport && (
                                <Tooltip title={translations.cbwalletreport} arrow>
                                    <IconButton
                                        className="mw-report-btn"
                                        aria-label={translations.cbwalletreport}
                                        onClick={onOpenReport}
                                    >
                                        <AssessmentOutlinedIcon />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </div>
                    )}
                </div>
                {canExportWallets && (
                    <div className="mw-header-actions">
                        <ExportButton onExport={handleExport} disabled={exportLoading} />
                    </div>
                )}
            </div>

            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cbwalletaccounts}</span>
                        <span className="kpi-value">{stats.totalAccounts || 0}</span>
                    </div>
                    <div className="kpi-icon-box"><PeopleIcon /></div>
                </div>
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cbwalletliability}</span>
                        <span className="kpi-value">{formatKpiMoney("totalLiabilityBalance")}</span>
                    </div>
                    <div className="kpi-icon-box"><AccountBalanceWalletOutlinedIcon /></div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cbtotalearned}</span>
                        <span className="kpi-value">{formatKpiMoney("totalCashbackEarned")}</span>
                    </div>
                    <div className="kpi-icon-box"><TrendingUpIcon /></div>
                </div>
                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalredeemed}</span>
                        <span className="kpi-value">{formatKpiMoney("totalRedeemed")}</span>
                        <span className="kpi-sub">{translations.expired}: {formatKpiMoney("totalExpired")}</span>
                    </div>
                    <div className="kpi-icon-box"><CheckCircleOutlineIcon /></div>
                </div>
            </div>

            {loading ? (
                <TableSkeleton rows={6} columns={7} />
            ) : (
                <>
                    <div className="tablediv">
                        <table className="cashbacktable">
                            <thead>
                                <tr>
                                    <th onClick={() => handleSort("customername")}>
                                        {translations.customer} {renderSortIcon("customername")}
                                    </th>
                                    <th onClick={() => handleSort("customerphone")}>
                                        {translations.phone} {renderSortIcon("customerphone")}
                                    </th>
                                    <th onClick={() => handleSort("availableBalance")}>
                                        {translations.walletbalance} {renderSortIcon("availableBalance")}
                                    </th>
                                    <th onClick={() => handleSort("lifetimeCashbackEarned")}>
                                        {translations.cbtotalearned} {renderSortIcon("lifetimeCashbackEarned")}
                                    </th>
                                    <th onClick={() => handleSort("lifetimeRedeemed")}>
                                        {translations.gctotalredeemed} {renderSortIcon("lifetimeRedeemed")}
                                    </th>
                                    <th onClick={() => handleSort("lifetimeExpired")}>
                                        {translations.expired} {renderSortIcon("lifetimeExpired")}
                                    </th>
                                    <th>{translations.actions}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedAccounts.length === 0 ? (
                                    <tr>
                                        <td colSpan={7}>{translations.norecordsfound}</td>
                                    </tr>
                                ) : (
                                    sortedAccounts.map((acc) => {
                                        const rowCurr = acc.currencyDetails || resolvedCurrency || currencyDetails;
                                        return (
                                            <tr key={acc._id || acc.accountId || acc.walletId}>
                                                <td><strong>{acc.customername || "-"}</strong></td>
                                                <td>{formatDisplayPhone(acc.customerphone)}</td>
                                                <td><strong>{fmt(acc.availableBalance, rowCurr)}</strong></td>
                                                <td>{fmt(acc.lifetimeCashbackEarned, rowCurr)}</td>
                                                <td>{fmt(acc.lifetimeRedeemed, rowCurr)}</td>
                                                <td>{fmt(acc.lifetimeExpired, rowCurr)}</td>
                                                <td>
                                                    <div className="table-action-btns">
                                                        <ViewButton
                                                            tooltipTitle={translations.cbwalletledger}
                                                            onClick={() => {
                                                                const targetId = acc._id || acc.accountId || acc.customerid;
                                                                if (!targetId) return;
                                                                navigate(`/Marketing/WalletLedger/${encodeURIComponent(targetId)}`, {
                                                                    state: { account: acc, businessId: selectedBusinessId },
                                                                });
                                                            }}
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalRecords={totalRecords}
                        pageSize={pageSize}
                        pageSizeOptions={[10, 15, 20, 50]}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={(newSize) => {
                            setPageSize(newSize);
                            setCurrentPage(1);
                        }}
                    />
                </>
            )}
        </>
    );
};

export default CustomerWalletsTab;
