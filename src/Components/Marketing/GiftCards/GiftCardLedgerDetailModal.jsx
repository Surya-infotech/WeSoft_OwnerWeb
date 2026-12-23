import { useLanguage } from "../../../Context/useLanguage";
import { formatGiftCardChannelLabel, formatGiftCardTypeLabel } from "../../../utils/giftCardChannel";
import "../../../Scss/Pages/Custom/deletemodal.scss";

/**
 * Standard detail modal displaying full gift-card ledger transaction metadata and note/reason.
 */
const GiftCardLedgerDetailModal = ({
    open,
    onClose,
    row,
    cardCode = "",
    formatAmount,
    onNavigateOrder,
}) => {
    const { translations } = useLanguage();

    if (!open || !row) return null;

    const txType = String(row.transactionType || "").trim().toLowerCase();
    const typeLabel = formatGiftCardTypeLabel(txType, translations);
    const displayCardCode = cardCode || row.maskedCode || (row.giftCardId ? `#${row.giftCardId}` : "-");
    const dateDisplay =
        row.createdAtFormatted ||
        (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-");
    const amountDisplay = typeof formatAmount === "function" ? formatAmount(row.amount || 0) : String(row.amount ?? 0);
    const balanceAfterDisplay =
        typeof formatAmount === "function" ? formatAmount(row.balanceAfter || 0) : String(row.balanceAfter ?? 0);
    const channelDisplay = formatGiftCardChannelLabel(row.channel, translations);
    const resolvedOrderId = row.orderId || row.orderid || null;
    const orderDisplay = row.orderno ? `#${row.orderno}` : resolvedOrderId ? `#${resolvedOrderId}` : "-";
    const noteDisplay =
        (row.reason && String(row.reason).trim()) ||
        (row.orderno ? `#${row.orderno}` : resolvedOrderId ? `#${resolvedOrderId}` : translations.noreasonspecified);

    return (
        <>
            <div className="modal fade show ledger-detail-modal" tabIndex="-1" onClick={onClose}>
                <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                {translations.gccardledger} - {translations.viewdetails}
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
                                    <span className="detail-hero-sub">{displayCardCode}</span>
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
                                    <span className="detail-label">{translations.gccardcode}</span>
                                    <span className="detail-value">{displayCardCode}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.orderno}</span>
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

export default GiftCardLedgerDetailModal;
