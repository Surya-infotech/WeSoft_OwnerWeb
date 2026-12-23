import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import WarningModal from "../Custom/WarningModal";
import PageSkeleton from "../Custom/PageSkeleton";
import TableSkeleton from "../Custom/TableSkeleton";
import Pagination from "../Custom/Pagination";
import ExportButton from "../Custom/ExportButton";
import ViewButton from "../Custom/ViewButton";
import WalletLedgerDetailModal from "../../Components/Marketing/Cashback/WalletLedgerDetailModal";
import { useAuth } from "../../Middleware/Auth";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../utils/FormatCurrency";
import { formatDisplayPhone } from "../../utils/formatPhone";
import { exportTableData } from "../../utils/exportTableData";
import "../../Scss/Marketing/Cashback/cashback.scss";
import "../../Scss/Marketing/Cashback/getcashback.scss";

const WalletLedger = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams();
    const { ownerId, logoutUser, token: authToken } = useAuth();
    const { translations } = useLanguage();
    const { canView, canExport, isManager } = usePermissions();
    const { hasCashbackAccess, loading: moduleLoading } = useSubscriptionModules();
    const { selectedBusiness, loading: contextLoading } = useBranchFiscal();

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const token =
        authToken ||
        localStorage.getItem(import.meta.env.VITE_OWNERTOKEN_NAME) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const stateAccount = location.state?.account || null;

    const effectiveBusinessId =
        (location.state?.businessId != null ? String(location.state.businessId) : "") ||
        (selectedBusiness !== undefined && selectedBusiness !== null && selectedBusiness !== ""
            ? String(selectedBusiness)
            : "");

    const canViewCashback = canView("cashback");
    const canExportCashback = canExport("cashback");

    const [loading, setLoading] = useState(true);
    const [walletAccount, setWalletAccount] = useState(stateAccount);
    const [ledger, setLedger] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState(stateAccount?.currencyDetails || {});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);
    const [exportLoading, setExportLoading] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const [selectedLedgerRow, setSelectedLedgerRow] = useState(null);

    const customerDisplay = walletAccount?.customername || walletAccount?.customerphone || "";
    const currencyBadge = walletAccount?.currency ? ` (${walletAccount.currency})` : "";

    useEffect(() => {
        const titleBase = translations.cbwalletledger;
        if (titleBase) {
            document.title = customerDisplay
                ? `${titleBase} - ${customerDisplay} | ${softwareName}`
                : `${titleBase} | ${softwareName}`;
        }
    }, [translations.cbwalletledger, customerDisplay, softwareName]);

    const handleUnauthorized = useCallback(
        (data) => HandleUnauthorized(data, logoutUser, navigate),
        [logoutUser, navigate]
    );

    const fetchLedger = useCallback(async (signal) => {
        if (!ownerId || !id || !hasCashbackAccess || !canViewCashback) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoading(true);
        try {
            const params = new URLSearchParams({
                ...(effectiveBusinessId ? { businessId: effectiveBusinessId } : {}),
                page: String(currentPage),
                limit: String(pageSize),
            });
            const res = await fetch(
                `${backendUrl}/Owner/Marketing/GetWalletLedger/${ownerId}/${encodeURIComponent(id)}?${params.toString()}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    signal,
                }
            );
            const data = await res.json().catch(() => ({}));
            if (signal?.aborted) return;
            if (handleUnauthorized(data)) return;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
                return;
            }
            if (data.account) setWalletAccount(data.account);
            setLedger(Array.isArray(data.ledger) ? data.ledger : []);
            setTotalPages(Number(data.totalPages || 1));
            setTotalRecords(Number(data.totalRecords || 0));
            setCurrencyDetails(data.currencyDetails || {});
        } catch (err) {
            if (err?.name !== "AbortError") {
                setWarningMessage(translations.servererror);
            }
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, [
        ownerId,
        id,
        hasCashbackAccess,
        canViewCashback,
        token,
        logoutUser,
        navigate,
        effectiveBusinessId,
        currentPage,
        pageSize,
        backendUrl,
        handleUnauthorized,
        translations.servererror,
    ]);

    useEffect(() => {
        if (moduleLoading || contextLoading) return undefined;
        const controller = new AbortController();
        fetchLedger(controller.signal);
        return () => controller.abort();
    }, [fetchLedger, moduleLoading, contextLoading]);

    const fmt = useCallback(
        (val) => formatCurrencyFromDetails(val || 0, currencyDetails),
        [currencyDetails]
    );

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const baseParams = {
                ...(effectiveBusinessId ? { businessId: effectiveBusinessId } : {}),
                limit: "100",
            };
            const firstRes = await fetch(
                `${backendUrl}/Owner/Marketing/GetWalletLedger/${ownerId}/${encodeURIComponent(id)}?${new URLSearchParams({ ...baseParams, page: "1" }).toString()}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const firstData = await firstRes.json().catch(() => ({}));
            if (handleUnauthorized(firstData)) return;
            if (!firstRes.ok) {
                setWarningMessage(firstData.message || translations.servererror);
                return;
            }
            const pages = Math.max(1, Number(firstData.totalPages || 1));
            const allRows = [...(Array.isArray(firstData.ledger) ? firstData.ledger : [])];
            for (let p = 2; p <= pages; p += 1) {
                const res = await fetch(
                    `${backendUrl}/Owner/Marketing/GetWalletLedger/${ownerId}/${encodeURIComponent(id)}?${new URLSearchParams({ ...baseParams, page: String(p) }).toString()}`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json",
                            "x-user": "admin",
                        },
                    }
                );
                const pageData = await res.json().catch(() => ({}));
                if (res.ok && Array.isArray(pageData.ledger)) {
                    allRows.push(...pageData.ledger);
                }
            }
            if (allRows.length === 0) {
                setWarningMessage(translations.norecordsfound);
                return;
            }
            const expCurr = firstData.currencyDetails || currencyDetails;
            exportTableData({
                format,
                title: `${translations.cbwalletledger} - ${customerDisplay || id}`,
                filename: `wallet_ledger_${id}`,
                headers: [
                    translations.date,
                    translations.branch,
                    translations.type,
                    translations.Amount,
                    translations.balanceafter,
                    translations.expirydate,
                    translations.note,
                ],
                rows: allRows.map((row) => {
                    const txType = String(row.type || row.transactionType || "-").toLowerCase().trim();
                    const typeLabel = translations[`loyaltytype_${txType}`] || txType.replace(/_/g, " ");
                    const amt = Number(row.amountDelta ?? row.amount ?? 0);
                    return [
                        row.createdAtFormatted || (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-"),
                        row.branchname || "-",
                        typeLabel,
                        formatCurrencyFromDetails(amt, expCurr, reportTableCurrencyOptions),
                        formatCurrencyFromDetails(row.balanceAfter || 0, expCurr, reportTableCurrencyOptions),
                        row.expiresAtFormatted || (row.expiresAt ? new Date(row.expiresAt).toLocaleDateString() : "-"),
                        row.reason || (row.orderno ? `#${row.orderno}` : row.orderid ? `#${row.orderid}` : "-"),
                    ];
                }),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    const handleBack = () => {
        navigate("/Marketing/Cashback", { state: { activeTab: "wallets" } });
    };

    if (moduleLoading || contextLoading) {
        return <PageSkeleton />;
    }

    return (
        <div className="Cashback-container">
            <div className="cashback-container">
                <div className="cashback-header-top">
                    <h6 className="cashback-headingname">
                        {translations.cbwalletledger}
                        {customerDisplay ? ` — ${customerDisplay}${currencyBadge}` : ""}
                    </h6>
                    <button type="button" className="cashback-back" onClick={handleBack}>
                        <ArrowBackIcon className="cashback-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>

                {warningMessage ? <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} /> : null}

                {!canViewCashback ? (
                    <div className="cashback-form-container">
                        <div className="cashback-locked-card">
                            <h4>{translations.permissiondenied}</h4>
                        </div>
                    </div>
                ) : !hasCashbackAccess ? (
                    <div className="cashback-form-container">
                        <div className="cashback-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>{translations.cbmodulelockeddesc}</p>
                            {!isManager && (
                                <button
                                    type="button"
                                    className="upgrade-plan-btn"
                                    onClick={() => navigate("/System/PlanList")}
                                >
                                    {translations.upgradeplan}
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="cashback-form-container">
                        <div className="cashback-header">
                            <div className="mw-ledger-meta">
                                {walletAccount?.customerphone ? (
                                    <span className="mw-ledger-chip">
                                        <strong>{translations.phone}:</strong> {formatDisplayPhone(walletAccount.customerphone)}
                                    </span>
                                ) : null}
                                {walletAccount?.currency ? (
                                    <span className="mw-badge active">{walletAccount.currency}</span>
                                ) : null}
                            </div>

                            {canExportCashback && (
                                <div className="mw-header-actions">
                                    <ExportButton onExport={handleExport} disabled={exportLoading || loading} />
                                </div>
                            )}
                        </div>

                        <div className="kpi-summary-cards">
                            <div className="kpi-card primary">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.currentbalance}</span>
                                    <span className="kpi-value">{fmt(walletAccount?.availableBalance)}</span>
                                </div>
                                <div className="kpi-icon-box"><AccountBalanceWalletOutlinedIcon /></div>
                            </div>
                            <div className="kpi-card positive">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.cbtotalearned}</span>
                                    <span className="kpi-value">{fmt(walletAccount?.lifetimeCashbackEarned)}</span>
                                </div>
                                <div className="kpi-icon-box"><TrendingUpIcon /></div>
                            </div>
                            <div className="kpi-card info">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.gctotalredeemed}</span>
                                    <span className="kpi-value">{fmt(walletAccount?.lifetimeRedeemed)}</span>
                                </div>
                                <div className="kpi-icon-box"><CheckCircleOutlineIcon /></div>
                            </div>
                            <div className="kpi-card warning">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.expired}</span>
                                    <span className="kpi-value">{fmt(walletAccount?.lifetimeExpired)}</span>
                                </div>
                                <div className="kpi-icon-box"><EventBusyOutlinedIcon /></div>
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
                                                <th>{translations.date}</th>
                                                <th>{translations.branch}</th>
                                                <th>{translations.type}</th>
                                                <th>{translations.Amount}</th>
                                                <th>{translations.balanceafter}</th>
                                                <th>{translations.expirydate}</th>
                                                <th>{translations.note}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {ledger.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="mw-table-empty-cell">
                                                        {translations.norecordsfound}
                                                    </td>
                                                </tr>
                                            ) : (
                                                ledger.map((row) => {
                                                    const txType = String(row.type || row.transactionType || "-").toLowerCase().trim();
                                                    const typeLabel =
                                                        translations[`loyaltytype_${txType}`] || txType.replace(/_/g, " ");
                                                    const amt = Number(row.amountDelta ?? row.amount ?? 0);
                                                    const formattedAmt =
                                                        amt > 0
                                                            ? `+${fmt(amt)}`
                                                            : amt < 0
                                                                ? `-${fmt(Math.abs(amt))}`
                                                                : fmt(0);
                                                    return (
                                                        <tr key={row._id || row.ledgerId}>
                                                            <td>
                                                                {row.createdAtFormatted ||
                                                                    (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-")}
                                                            </td>
                                                            <td>{row.branchname || "-"}</td>
                                                            <td>
                                                                <span className={`mw-badge ${txType}`}>
                                                                    {typeLabel}
                                                                </span>
                                                            </td>
                                                            <td className={amt >= 0 ? "text-success fw-bold" : "text-danger fw-bold"}>
                                                                {formattedAmt}
                                                            </td>
                                                            <td>{fmt(row.balanceAfter)}</td>
                                                            <td>
                                                                {row.expiresAtFormatted ||
                                                                    (row.expiresAt ? new Date(row.expiresAt).toLocaleDateString() : "-")}
                                                            </td>
                                                            <td>
                                                                <div className="table-action-btns">
                                                                    <ViewButton onClick={() => setSelectedLedgerRow(row)} />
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
                                    pageSizeOptions={[10, 15, 25, 50]}
                                    onPageChange={setCurrentPage}
                                    onPageSizeChange={(newSize) => {
                                        setPageSize(newSize);
                                        setCurrentPage(1);
                                    }}
                                />
                            </>
                        )}
                    </div>
                )}

                <WalletLedgerDetailModal
                    open={Boolean(selectedLedgerRow)}
                    onClose={() => setSelectedLedgerRow(null)}
                    row={selectedLedgerRow}
                    customerLabel={
                        walletAccount?.customername
                            ? `${walletAccount.customername}${walletAccount.customerphone ? ` (${formatDisplayPhone(walletAccount.customerphone)})` : ""}`
                            : (walletAccount?.customerphone ? formatDisplayPhone(walletAccount.customerphone) : "")
                    }
                    formatAmount={fmt}
                    onNavigateOrder={(orderId) => {
                        setSelectedLedgerRow(null);
                        navigate(`/Home/OrderDetail/${orderId}`);
                    }}
                />
            </div>
        </div>
    );
};

export default WalletLedger;