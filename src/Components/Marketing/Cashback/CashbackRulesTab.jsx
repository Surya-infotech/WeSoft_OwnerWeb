import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import { IconButton, Tooltip } from "@mui/material";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import EditButton from "../../../Pages/Custom/EditButton";
import DeleteButton from "../../../Pages/Custom/DeleteButton";
import DeleteModal from "../../../Pages/Custom/DeleteModal";
import ExportButton from "../../../Pages/Custom/ExportButton";
import SearchInput from "../../../Pages/Custom/SearchInput";
import Pagination from "../../../Pages/Custom/Pagination";
import TableSkeleton from "../../../Pages/Custom/TableSkeleton";
import { useLanguage } from "../../../Context/useLanguage";
import { exportTableData } from "../../../utils/exportTableData";
import CashbackRuleModal from "./CashbackRuleModal";
import "../../../Scss/Marketing/Cashback/getcashback.scss";

const CashbackRulesTab = ({
    selectedBusinessId,
    branches = [],
    hasMultipleCurrencies: propMultiCurr = false,
    availableCurrencies: propAvailCurrs = [],
    canAddRule = false,
    canEditRule = false,
    canDeleteRule = false,
    canExportRules = false,
    canViewReport = false,
    onOpenReport,
    ownerId,
    token,
    backendUrl,
    onAlert,
    onWarning,
    onUnauthorized,
    onMetaLoaded,
}) => {
    const { translations } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [rules, setRules] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortColumn, setSortColumn] = useState("");
    const [sortDirection, setSortDirection] = useState("asc");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [resolvedBranches, setResolvedBranches] = useState(branches);
    const [hasMultipleCurrencies, setHasMultipleCurrencies] = useState(Boolean(propMultiCurr));
    const [availableCurrencies, setAvailableCurrencies] = useState(propAvailCurrs);

    const [ruleModalState, setRuleModalState] = useState({ open: false, rule: null });
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [exportLoading, setExportLoading] = useState(false);

    const fetchRules = useCallback(async (signal) => {
        if (!selectedBusinessId || !ownerId) return;
        setLoading(true);
        try {
            const params = new URLSearchParams({
                businessId: String(selectedBusinessId),
            });
            const res = await fetch(`${backendUrl}/Owner/Marketing/CashbackRules/${ownerId}?${params.toString()}`, {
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
            setRules(Array.isArray(data.rules) ? data.rules : []);
            if (Array.isArray(data.branches)) {
                const scoped = selectedBusinessId
                    ? data.branches.filter((b) => Number(b.businessid) === Number(selectedBusinessId))
                    : data.branches;
                setResolvedBranches(scoped);
            }
            if (data.hasMultipleCurrencies !== undefined) setHasMultipleCurrencies(Boolean(data.hasMultipleCurrencies));
            if (Array.isArray(data.availableCurrencies)) setAvailableCurrencies(data.availableCurrencies);
            onMetaLoaded?.(data);
        } catch (err) {
            if (err?.name !== "AbortError") onWarning?.(translations.servererror);
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, [selectedBusinessId, ownerId, backendUrl, token, onUnauthorized, onWarning, onMetaLoaded, translations.servererror]);

    useEffect(() => {
        setResolvedBranches([]);
    }, [selectedBusinessId]);

    useEffect(() => {
        const controller = new AbortController();
        fetchRules(controller.signal);
        return () => controller.abort();
    }, [fetchRules]);

    const scopedModalBranches = useMemo(() => {
        const source = resolvedBranches.length > 0 ? resolvedBranches : branches;
        const list = Array.isArray(source) ? source : [];
        if (!selectedBusinessId) return list;
        return list.filter((b) => Number(b?.businessid) === Number(selectedBusinessId));
    }, [resolvedBranches, branches, selectedBusinessId]);

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const targetId = deleteTarget.ruleId || deleteTarget._id;
            const res = await fetch(`${backendUrl}/Owner/Marketing/CashbackRules/${ownerId}/${targetId}`, {
                method: "DELETE",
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
            onAlert?.(data.message || translations.deletedsuccessfully);
            setDeleteTarget(null);
            fetchRules();
        } catch {
            onWarning?.(translations.servererror);
        } finally {
            setDeleting(false);
        }
    };

    const handleToggleStatus = async (rule) => {
        if (!canEditRule || !rule) return;
        const targetId = rule.ruleId || rule._id;
        const nextStatus = !rule.status;
        try {
            const res = await fetch(`${backendUrl}/Owner/Marketing/CashbackRules/${ownerId}/${targetId}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({ status: nextStatus }),
            });
            const data = await res.json().catch(() => ({}));
            if (onUnauthorized && onUnauthorized(data)) return;
            if (!res.ok) {
                onWarning?.(data.message || translations.servererror);
                return;
            }
            setRules((prev) =>
                prev.map((item) =>
                    (item.ruleId || item._id) === targetId ? { ...item, status: nextStatus } : item
                )
            );
            onAlert?.(data.message || translations.savedsuccessfully);
        } catch {
            onWarning?.(translations.servererror);
        }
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

    const sortedRules = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = !q
            ? rules
            : rules.filter((rule) =>
                String(rule.title || "").toLowerCase().includes(q)
            );
        if (!sortColumn) return filtered;
        return [...filtered].sort((a, b) => {
            const av = a[sortColumn];
            const bv = b[sortColumn];
            if (typeof av === "number" || typeof bv === "number") {
                return sortDirection === "asc" ? (Number(av || 0) - Number(bv || 0)) : (Number(bv || 0) - Number(av || 0));
            }
            if (typeof av === "boolean" || typeof bv === "boolean") {
                return sortDirection === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
            }
            return sortDirection === "asc"
                ? String(av || "").localeCompare(String(bv || ""))
                : String(bv || "").localeCompare(String(av || ""));
        });
    }, [rules, searchQuery, sortColumn, sortDirection]);

    const totalRecords = sortedRules.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedRules = sortedRules.slice((safePage - 1) * pageSize, safePage * pageSize);

    const handleExport = (format) => {
        if (sortedRules.length === 0) {
            onWarning?.(translations.norecordsfound);
            return;
        }
        setExportLoading(true);
        try {
            exportTableData({
                format,
                title: translations.cbrules || translations.cashback,
                filename: "cashback_rules",
                headers: [
                    translations.title,
                    translations.scope,
                    translations.loyaltyexpirydays,
                    translations.priority,
                    translations.status,
                ],
                rows: sortedRules.map((rule) => [
                    rule.title || "-",
                    rule.level === "branch" ? translations.branchlevel : translations.businesslevel,
                    rule.cashbackExpiryDays > 0 ? `${rule.cashbackExpiryDays}` : translations.gcneverexpires,
                    String(rule.priority ?? 0),
                    rule.status ? translations.active : translations.inactive,
                ]),
            });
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
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setCurrentPage(1);
                        }}
                        placeholder={translations.searchPlaceholder}
                    />
                    {canViewReport && onOpenReport && (
                        <div className="report-filter-bar">
                            <Tooltip title={translations.cbwalletreport} arrow>
                                <IconButton
                                    className="mw-report-btn"
                                    aria-label={translations.cbwalletreport}
                                    onClick={onOpenReport}
                                >
                                    <AssessmentOutlinedIcon />
                                </IconButton>
                            </Tooltip>
                        </div>
                    )}
                </div>
                {(canAddRule || canExportRules) && (
                    <div className="mw-header-actions">
                        {canAddRule && (
                            <button
                                type="button"
                                className="add-new-btn"
                                onClick={() => setRuleModalState({ open: true, rule: null })}
                            >
                                {translations.cbaddrule}
                            </button>
                        )}
                        {canExportRules && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                )}
            </div>

            {loading ? (
                <TableSkeleton rows={6} columns={canEditRule || canDeleteRule ? 6 : 5} />
            ) : (
                <>
                    <div className="tablediv">
                        <table className="cashbacktable">
                            <thead>
                                <tr>
                                    <th onClick={() => handleSort("title")}>
                                        {translations.title} {renderSortIcon("title")}
                                    </th>
                                    <th onClick={() => handleSort("level")}>
                                        {translations.scope} {renderSortIcon("level")}
                                    </th>
                                    <th onClick={() => handleSort("cashbackExpiryDays")}>
                                        {translations.loyaltyexpirydays} {renderSortIcon("cashbackExpiryDays")}
                                    </th>
                                    <th onClick={() => handleSort("priority")}>
                                        {translations.priority} {renderSortIcon("priority")}
                                    </th>
                                    <th onClick={() => handleSort("status")}>
                                        {translations.status} {renderSortIcon("status")}
                                    </th>
                                    {(canEditRule || canDeleteRule) && <th>{translations.actions}</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedRules.length === 0 ? (
                                    <tr>
                                        <td colSpan={canEditRule || canDeleteRule ? 6 : 5}>
                                            {translations.norecordsfound}
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedRules.map((rule) => (
                                        <tr key={rule._id || rule.ruleId}>
                                            <td>
                                                <strong>{rule.title}</strong>
                                                {rule.happyHours?.enabled ? (
                                                    <div className="mw-rule-sub is-primary">
                                                        {translations.cbhappyhours}: {rule.happyHours.startTime}-{rule.happyHours.endTime}
                                                    </div>
                                                ) : null}
                                            </td>
                                            <td>{rule.level === "branch" ? translations.branchlevel : translations.businesslevel}</td>
                                            <td>{rule.cashbackExpiryDays > 0 ? `${rule.cashbackExpiryDays}` : translations.gcneverexpires}</td>
                                            <td>{rule.priority ?? 0}</td>
                                            <td>
                                                <CustomSwitch
                                                    checked={Boolean(rule.status)}
                                                    onChange={() => handleToggleStatus(rule)}
                                                    disabled={!canEditRule}
                                                />
                                            </td>
                                            {(canEditRule || canDeleteRule) && (
                                                <td>
                                                    <div className="table-action-btns">
                                                        {canEditRule && (
                                                            <EditButton onClick={() => setRuleModalState({ open: true, rule })} />
                                                        )}
                                                        {canDeleteRule && (
                                                            <DeleteButton onClick={() => setDeleteTarget(rule)} />
                                                        )}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <Pagination
                        currentPage={safePage}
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

            <CashbackRuleModal
                open={ruleModalState.open}
                rule={ruleModalState.rule}
                selectedBusinessId={selectedBusinessId}
                branches={scopedModalBranches}
                hasMultipleCurrencies={hasMultipleCurrencies}
                availableCurrencies={availableCurrencies}
                ownerId={ownerId}
                token={token}
                backendUrl={backendUrl}
                onClose={() => setRuleModalState({ open: false, rule: null })}
                onSuccess={(msg) => {
                    onAlert?.(msg);
                    fetchRules();
                }}
                onWarning={onWarning}
                onUnauthorized={onUnauthorized}
            />

            <DeleteModal
                open={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onDelete={handleDelete}
                name={deleteTarget?.title || ""}
                headingname={translations.cbdeleterule}
                isLoading={deleting}
            />
        </>
    );
};

export default CashbackRulesTab;
