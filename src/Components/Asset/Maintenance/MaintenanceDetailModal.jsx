import { useLanguage } from '../../../Context/useLanguage';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import "../../../Scss/Pages/Custom/deletemodal.scss";

const MaintenanceDetailModal = ({ open, onClose, log, formatCost }) => {
    const { translations } = useLanguage();

    const serviceTypeTranslations = {
        preventive: translations.preventive,
        repair: translations.repair,
        inspection: translations.inspection,
        upgrade: translations.upgrade
    };

    const statusTranslations = {
        in_use: translations.inuse,
        in_storage: translations.instorage,
        under_maintenance: translations.undermaintenance,
        in_transit: translations.intransit,
        damaged: translations.damaged,
        disposed: translations.disposed
    };

    if (!open || !log) return null;

    const formattedCost = formatCost
        ? formatCost(log.servicecost, log)
        : formatCurrencyFromDetails(log.servicecost, {
            ...log,
            currencysymbol: log?.currencysymbol || "",
            currencyposition: log?.currencyposition || "before",
            decimal: log?.decimal !== undefined ? log.decimal : 2,
            thousandseparator: log?.thousandseparator || ",",
            decimalseparator: log?.decimalseparator || "."
        });
    const isOverdue = log.nextduedate && new Date(log.nextduedate) < new Date();

    return (
        <>
            <div className="modal fade show maintenance-detail-modal" tabIndex="-1">
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                {translations.maintenance} - {translations.viewdetails}
                            </h5>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                aria-label={translations.close}
                            />
                        </div>

                        <div className="modal-body maintenance-detail-body">
                            {/* Top Banner / Asset Card */}
                            <div className="detail-hero-card">
                                <div className="detail-hero-info">
                                    <h4 className="detail-asset-name">{log.assetname || "—"}</h4>
                                </div>
                                <div className="detail-hero-status">
                                    <span className={`badge-status ${log.statusafterservice || 'in_use'}`}>
                                        {statusTranslations[log.statusafterservice] || log.statusafterservice || "—"}
                                    </span>
                                </div>
                            </div>

                            {/* Details Grid */}
                            <div className="detail-grid">
                                <div className="detail-item">
                                    <span className="detail-label">{translations.servicetype}</span>
                                    <span className="detail-value">
                                        {serviceTypeTranslations[log.servicetype] || log.servicetype || "—"}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.servicedate}</span>
                                    <span className="detail-value">{log.servicedate || "—"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.servicecost}</span>
                                    <span className="detail-value cost-value">
                                        {formattedCost}
                                        {log.currency && (
                                            <span className="currency-note">
                                                ({log.currency})
                                            </span>
                                        )}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.nextduedate}</span>
                                    <span className={`detail-value ${isOverdue ? 'overdue-text' : ''}`}>
                                        {log.nextduedate || "—"}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.servicecompany}</span>
                                    <span className="detail-value">{log.vendorname || "—"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.technician}</span>
                                    <span className="detail-value">{log.technicianname || "—"}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.branch}</span>
                                    <span className="detail-value">{log.branchname || "—"}</span>
                                </div>
                            </div>

                            {/* Description / Notes Section */}
                            {log.description && (
                                <div className="detail-description-box">
                                    <span className="detail-label">{translations.description}</span>
                                    <p className="detail-description-text">{log.description}</p>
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

export default MaintenanceDetailModal;