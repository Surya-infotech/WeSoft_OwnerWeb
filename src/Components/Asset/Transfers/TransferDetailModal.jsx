import { useLanguage } from '../../../Context/useLanguage';
import "../../../Scss/Pages/Custom/deletemodal.scss";

const TransferDetailModal = ({ open, onClose, transfer }) => {
    const { translations } = useLanguage();

    const transferStatusTranslations = {
        dispatched: translations.dispatched,
        received: translations.received,
        cancelled: translations.cancelled
    };

    if (!open || !transfer) return null;

    return (
        <>
            <div className="modal fade show transfer-detail-modal" tabIndex="-1">
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                {translations.transfers} - {translations.viewdetails}
                            </h5>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                aria-label={translations.close}
                            />
                        </div>

                        <div className="modal-body transfer-detail-body">
                            {/* Top Hero Card */}
                            <div className="detail-hero-card">
                                <div className="detail-hero-info">
                                    <h4 className="detail-asset-name">{transfer.assetname || "—"}</h4>
                                </div>
                                <div className="detail-hero-status">
                                    <span className={`badge-status ${transfer.status || 'dispatched'}`}>
                                        {transferStatusTranslations[transfer.status] || transfer.status || "—"}
                                    </span>
                                </div>
                            </div>

                            {/* Details Grid */}
                            <div className="detail-grid">
                                <div className="detail-item">
                                    <span className="detail-label">{translations.frombranch}</span>
                                    <span className="detail-value">{transfer.frombranchname || "—"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.tobranch}</span>
                                    <span className="detail-value">{transfer.tobranchname || "—"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.transferdate}</span>
                                    <span className="detail-value">{transfer.transferdate || "—"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.receiveddate}</span>
                                    <span className="detail-value">{transfer.receiveddate || "—"}</span>
                                </div>
                            </div>

                            {/* Reason Section */}
                            {transfer.reason && (
                                <div className="detail-description-box">
                                    <span className="detail-label">{translations.reason}</span>
                                    <p className="detail-description-text">{transfer.reason}</p>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary" onClick={onClose}>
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

export default TransferDetailModal;