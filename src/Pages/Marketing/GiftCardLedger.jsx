import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import moment from "moment";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import WarningModal from "../Custom/WarningModal";
import PageSkeleton from "../Custom/PageSkeleton";
import TableSkeleton from "../Custom/TableSkeleton";
import Pagination from "../Custom/Pagination";
import ExportButton from "../Custom/ExportButton";
import ViewButton from "../Custom/ViewButton";
import GiftCardLedgerDetailModal from "../../Components/Marketing/GiftCards/GiftCardLedgerDetailModal";
import { formatGiftCardChannelLabel, formatGiftCardTypeLabel } from "../../utils/giftCardChannel";
import { useAuth } from "../../Middleware/Auth";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../utils/FormatCurrency";
import { exportTableData } from "../../utils/exportTableData";
import { formatDisplayPhone } from "../../utils/formatPhone";
import "../../Scss/Marketing/GiftCards/giftcards.scss";
import "../../Scss/Marketing/GiftCards/getgiftcards.scss";

const GiftCardLedger = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams();
    const { ownerId, logoutUser, token: authToken } = useAuth();
    const { translations } = useLanguage();
    const { canView, canExport, isManager } = usePermissions();
    const { hasGiftCardsAccess, loading: moduleLoading } = useSubscriptionModules();
    const { loading: contextLoading } = useBranchFiscal();

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const token =
        authToken ||
        localStorage.getItem(import.meta.env.VITE_OWNERTOKEN_NAME) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const stateCard = location.state?.card || null;

    const canViewGiftCards = canView("giftCards");
    const canExportGiftCards = canExport("giftCards");

    const [loading, setLoading] = useState(true);
    const [card, setCard] = useState(stateCard);
    const [ledger, setLedger] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState(stateCard?.currencyDetails || {});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [warningMessage, setWarningMessage] = useState("");
    const [selectedLedgerRow, setSelectedLedgerRow] = useState(null);

    const cardCodeDisplay = card?.maskedCode || "";
    const currencyBadge = card?.currency ? ` (${card.currency})` : "";

    useEffect(() => {
        const titleBase = translations.gccardledger;
        if (titleBase) {
            document.title = cardCodeDisplay
                ? `${titleBase} - ${cardCodeDisplay} | ${softwareName}`
                : `${titleBase} | ${softwareName}`;
        }
    }, [translations.gccardledger, cardCodeDisplay, softwareName]);

    const handleUnauthorized = useCallback(
        (data) => HandleUnauthorized(data, logoutUser, navigate),
        [logoutUser, navigate]
    );

    const fetchDetail = useCallback(async (signal) => {
        if (!ownerId || !id || !hasGiftCardsAccess || !canViewGiftCards) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoading(true);
        try {
            const res = await fetch(
                `${backendUrl}/Owner/Marketing/GetGiftCardDetails/${ownerId}/${encodeURIComponent(id)}`,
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
            if (data.giftCard) setCard(data.giftCard);
            setLedger(Array.isArray(data.ledger) ? data.ledger : []);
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
        hasGiftCardsAccess,
        canViewGiftCards,
        token,
        logoutUser,
        navigate,
        backendUrl,
        handleUnauthorized,
        translations.servererror,
    ]);

    useEffect(() => {
        if (moduleLoading || contextLoading) return undefined;
        const controller = new AbortController();
        fetchDetail(controller.signal);
        return () => controller.abort();
    }, [fetchDetail, moduleLoading, contextLoading]);

    const fmt = useCallback(
        (val) => formatCurrencyFromDetails(val || 0, currencyDetails),
        [currencyDetails]
    );

    const getStatusLabel = (status) => {
        const s = String(status || "").toLowerCase();
        if (s === "active") return translations.active;
        if (s === "frozen") return translations.gcfrozen;
        if (s === "depleted") return translations.gcdepleted;
        if (s === "expired") return translations.expired;
        if (s === "cancelled") return translations.cancelled;
        return status || "-";
    };

    const totalRecords = ledger.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const pagedLedger = useMemo(() => {
        const safePage = Math.min(currentPage, totalPages);
        const start = (safePage - 1) * pageSize;
        return ledger.slice(start, start + pageSize);
    }, [ledger, currentPage, pageSize, totalPages]);

    const handleExport = (format) => {
        if (ledger.length === 0) {
            setWarningMessage(translations.norecordsfound);
            return;
        }
        exportTableData({
            format,
            title: `${translations.gccardledger} - ${cardCodeDisplay || id}`,
            filename: `gift_card_ledger_${id}`,
            headers: [
                translations.date,
                translations.branch,
                translations.type,
                translations.Amount,
                translations.balanceafter,
                translations.channel,
                translations.note,
            ],
            rows: ledger.map((row) => [
                row.createdAtFormatted || (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-"),
                row.branchname || "-",
                formatGiftCardTypeLabel(row.transactionType, translations),
                formatCurrencyFromDetails(row.amount || 0, currencyDetails, reportTableCurrencyOptions),
                formatCurrencyFromDetails(row.balanceAfter || 0, currencyDetails, reportTableCurrencyOptions),
                formatGiftCardChannelLabel(row.channel, translations),
                row.reason || (row.orderno ? `#${row.orderno}` : row.orderid ? `#${row.orderid}` : "-"),
            ]),
        });
    };

    const handleBack = () => {
        navigate("/Marketing/GiftCards");
    };

    if (moduleLoading || contextLoading) {
        return <PageSkeleton />;
    }

    const holderDisplay =
        card?.purchaserName ||
        (card?.purchaserPhone ? formatDisplayPhone(card.purchaserPhone) : "") ||
        card?.purchaserEmail ||
        "-";

    return (
        <div className="GiftCards-container">
            <div className="giftcards-container">
                <div className="giftcards-header-top">
                    <h6 className="giftcards-headingname">
                        {translations.gccardledger}
                        {cardCodeDisplay ? ` — ${cardCodeDisplay}${currencyBadge}` : ""}
                    </h6>
                    <button type="button" className="giftcards-back" onClick={handleBack}>
                        <ArrowBackIcon className="giftcards-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>

                {warningMessage ? <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} /> : null}

                {!canViewGiftCards ? (
                    <div className="giftcards-form-container">
                        <div className="giftcards-locked-card">
                            <h4>{translations.permissiondenied}</h4>
                        </div>
                    </div>
                ) : !hasGiftCardsAccess ? (
                    <div className="giftcards-form-container">
                        <div className="giftcards-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>{translations.gcmodulelockeddesc}</p>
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
                    <div className="giftcards-form-container">
                        <div className="giftcards-header gc-ledger-header">
                            <div className="gc-ledger-meta-grid">
                                <div className="gc-meta-item">
                                    <span className="gc-meta-label">{translations.customer}</span>
                                    <span className="gc-meta-value">{holderDisplay}</span>
                                </div>
                                {card?.purchaserPhone && card?.purchaserName ? (
                                    <div className="gc-meta-item">
                                        <span className="gc-meta-label">{translations.phone}</span>
                                        <span className="gc-meta-value">{formatDisplayPhone(card.purchaserPhone)}</span>
                                    </div>
                                ) : null}
                                {card?.issuedBranchName ? (
                                    <div className="gc-meta-item">
                                        <span className="gc-meta-label">{translations.branch}</span>
                                        <span className="gc-meta-value">{card.issuedBranchName}</span>
                                    </div>
                                ) : null}
                                <div className="gc-meta-item">
                                    <span className="gc-meta-label">{translations.expirydate}</span>
                                    <span className="gc-meta-value">
                                        {card?.expiresAtFormatted || (card?.expiresAt ? moment(card.expiresAt).format("DD/MM/YYYY") : translations.gcneverexpires)}
                                    </span>
                                </div>
                                {card?.status ? (
                                    <div className="gc-meta-item gc-meta-status">
                                        <span className="gc-meta-label">{translations.status}</span>
                                        <span className={`mw-badge ${card.status}`}>{getStatusLabel(card.status)}</span>
                                    </div>
                                ) : null}
                            </div>

                            {canExportGiftCards && (
                                <div className="mw-header-actions">
                                    <ExportButton onExport={handleExport} disabled={loading} />
                                </div>
                            )}
                        </div>

                        <div className="kpi-summary-cards">
                            <div className="kpi-card primary">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.currentbalance}</span>
                                    <span className="kpi-value">{fmt(card?.currentBalance)}</span>
                                </div>
                                <div className="kpi-icon-box"><AccountBalanceWalletOutlinedIcon /></div>
                            </div>
                            <div className="kpi-card positive">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.gcinitialamount}</span>
                                    <span className="kpi-value">{fmt(card?.initialAmount)}</span>
                                </div>
                                <div className="kpi-icon-box"><CardGiftcardIcon /></div>
                            </div>
                            <div className="kpi-card warning">
                                <div className="kpi-info">
                                    <span className="kpi-title">{translations.gctotalredeemed}</span>
                                    <span className="kpi-value">{fmt(card?.totalRedeemed)}</span>
                                </div>
                                <div className="kpi-icon-box"><CheckCircleOutlineIcon /></div>
                            </div>
                        </div>

                        {loading ? (
                            <TableSkeleton rows={6} columns={7} />
                        ) : (
                            <>
                                <div className="tablediv">
                                    <table className="giftcardtable">
                                        <thead>
                                            <tr>
                                                <th>{translations.date}</th>
                                                <th>{translations.branch}</th>
                                                <th>{translations.type}</th>
                                                <th>{translations.Amount}</th>
                                                <th>{translations.balanceafter}</th>
                                                <th>{translations.channel}</th>
                                                <th>{translations.note}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pagedLedger.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="mw-table-empty-cell">
                                                        {translations.norecordsfound}
                                                    </td>
                                                </tr>
                                            ) : (
                                                pagedLedger.map((row) => (
                                                    <tr key={row._id || row.ledgerId}>
                                                        <td>
                                                            {row.createdAtFormatted ||
                                                                (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-")}
                                                        </td>
                                                        <td>{row.branchname || "-"}</td>
                                                        <td>
                                                            <span className={`mw-badge ${row.transactionType}`}>
                                                                {formatGiftCardTypeLabel(row.transactionType, translations)}
                                                            </span>
                                                        </td>
                                                        <td><strong>{fmt(row.amount)}</strong></td>
                                                        <td>{fmt(row.balanceAfter)}</td>
                                                        <td>{formatGiftCardChannelLabel(row.channel, translations)}</td>
                                                        <td>
                                                            <div className="table-action-btns">
                                                                <ViewButton onClick={() => setSelectedLedgerRow(row)} />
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

                <GiftCardLedgerDetailModal
                    open={Boolean(selectedLedgerRow)}
                    onClose={() => setSelectedLedgerRow(null)}
                    row={selectedLedgerRow}
                    cardCode={cardCodeDisplay}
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

export default GiftCardLedger;
