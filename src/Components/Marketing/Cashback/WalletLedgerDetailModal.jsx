import { useLanguage } from "../../../Context/useLanguage";
import { formatGiftCardChannelLabel } from "../../../utils/giftCardChannel";
import { formatDisplayPhone } from "../../../utils/formatPhone";
import "../../../Scss/Pages/Custom/deletemodal.scss";

/**
 * Standard detail modal displaying full wallet ledger transaction metadata and note/reason.
 */
const WalletLedgerDetailModal = ({
    open,
    onClose,
    row,
    customerLabel = "",
    formatAmount,
    onNavigateOrder,
}) => {
    const { translations } = useLanguage();

    if (!open || !row) return null;

    const txType = String(row.type || row.transactionType || "").trim().toLowerCase();
    const typeLabel =
        translations[`loyaltytype_${txType}`] ||
        (txType ? txType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "-");

    const delta = Number(row.amountDelta ?? row.amount ?? 0);
    const fmtFn = typeof formatAmount === "function" ? formatAmount : (v) => String(v ?? 0);
    const amountDisplay =
        delta > 0 ? `+${fmtFn(delta)}` : delta < 0 ? `-${fmtFn(Math.abs(delta))}` : fmtFn(0);
    const balanceAfterDisplay = fmtFn(row.balanceAfter || 0);

    const dateDisplay =
        row.createdAtFormatted ||
        (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-");
    const expiryDisplay = row.expiresAt
        ? (row.expiresAtFormatted || new Date(row.expiresAt).toLocaleDateString())
        : "-";
    const channelDisplay = formatGiftCardChannelLabel(row.channel, translations);

    const phoneDisplay = row.customerphone ? formatDisplayPhone(row.customerphone) : "";
    const resolvedCustomer =
        customerLabel ||
        (row.customername && phoneDisplay
            ? `${row.customername} (${phoneDisplay})`
            : row.customername || phoneDisplay || "-");

    const resolvedOrderId = row.orderId || row.orderid || null;
    const orderDisplay = row.orderno
        ? `#${row.orderno}`
        : resolvedOrderId
            ? `#${resolvedOrderId}`
            : row.reservationno
                ? `Res #${row.reservationno}`
                : "-";

    const rawReason = row.reason && String(row.reason).trim();
    const rulePrefix = row.ruleTitle && !String(rawReason || "").includes(row.ruleTitle)
        ? `${row.ruleTitle} — `
        : "";
    const noteDisplay =
        rawReason
            ? `${rulePrefix}${rawReason}`
            : row.ruleTitle ||
              (row.orderno ? `#${row.orderno}` : resolvedOrderId ? `#${resolvedOrderId}` : translations.noreasonspecified);

    return (
        <>
            <div className="modal fade show ledger-detail-modal" tabIndex="-1" onClick={onClose}>
                <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                {translations.cbwalletledger} - {translations.viewdetails}
                            </h5>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                aria-label={translations.close}
                            />
                        </div>

                        <div className="modal-body ledger-detail-body">
                            <div className="detail-hero-card">
                                <div className="detail-hero-info">
                                    <h4 className="detail-hero-title">{amountDisplay}</h4>
                                    <span className="detail-hero-sub">{resolvedCustomer}</span>
                                </div>
                                <div className="detail-hero-status">
                                    <span className={`ledger-type-pill ${txType}`}>
                                        {typeLabel}
                                    </span>
                                </div>
                            </div>

                            <div className="detail-grid">
                                <div className="detail-item">
                                    <span className="detail-label">{translations.datetime}</span>
                                    <span className="detail-value">{dateDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.branch}</span>
                                    <span className="detail-value">{row.branchname || "-"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.balanceafter}</span>
                                    <span className="detail-value">{balanceAfterDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.channel}</span>
                                    <span className="detail-value">{channelDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.expirydate}</span>
                                    <span className="detail-value">{expiryDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">
                                        {row.reservationno && !row.orderno ? translations.reservationno || translations.orderno : translations.orderno}
                                    </span>
                                    <span className="detail-value">
                                        {resolvedOrderId && row.orderno && typeof onNavigateOrder === "function" ? (
                                            <button
                                                type="button"
                                                className="detail-order-link-btn"
                                                onClick={() => onNavigateOrder(resolvedOrderId)}
                                            >
                                                #{row.orderno}
                                            </button>
                                        ) : (
                                            orderDisplay
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="detail-description-box">
                                <span className="detail-label">{translations.note}</span>
                                <p className="detail-description-text">{noteDisplay}</p>
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={onClose}
                            >
                                {translations.close}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show modal-backdrop-top" onClick={onClose}></div>
        </>
    );
};

export default WalletLedgerDetailModal;
