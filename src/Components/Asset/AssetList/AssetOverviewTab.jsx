import EditIcon from '@mui/icons-material/Edit';
import { useLanguage } from '../../../Context/useLanguage';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import '../../../Scss/Asset/AssetList/assetoverview.scss';

const AssetOverviewTab = ({ assetData, branches, onEditClick, canEditAsset }) => {
    const { translations } = useLanguage();

    const statusTranslations = {
        in_use: translations.inuse,
        in_storage: translations.instorage,
        under_maintenance: translations.undermaintenance,
        under_repair: translations.underrepair,
        in_transit: translations.intransit,
        damaged: translations.damaged,
        disposed: translations.disposed
    };

    if (!assetData) return null;

    const branchObj = (branches || []).find(b => String(b.branchid) === String(assetData.branchid));
    const origBranchId = assetData.originalbranchid || assetData.branchid;
    const origBranchObj = (branches || []).find(b => String(b.branchid) === String(origBranchId));

    const currencyDetails = {
        ...origBranchObj,
        ...assetData,
        currencysymbol: assetData.originalcurrencysymbol || assetData.currencysymbol || origBranchObj?.currencysymbol || branchObj?.currencysymbol || "",
        currencyposition: assetData.originalcurrencyposition || assetData.currencyposition || origBranchObj?.currencyposition || branchObj?.currencyposition || "before",
        decimal: assetData.originaldecimal !== undefined ? assetData.originaldecimal : (assetData.decimal !== undefined ? assetData.decimal : (origBranchObj?.decimal !== undefined ? origBranchObj.decimal : 2)),
        thousandseparator: assetData.originalthousandseparator || assetData.thousandseparator || origBranchObj?.thousandseparator || ",",
        decimalseparator: assetData.originaldecimalseparator || assetData.decimalseparator || origBranchObj?.decimalseparator || "."
    };

    const formattedCost = assetData.purchasecost !== undefined && assetData.purchasecost !== ""
        ? formatCurrencyFromDetails(assetData.purchasecost, currencyDetails)
        : "—";

    const originalBranchName = assetData.originalbranchname || origBranchObj?.branchname;
    const currentBranchName = assetData.branchname || branchObj?.branchname;
    const hasDifferentOriginalBranch = Boolean(originalBranchName && currentBranchName && originalBranchName !== currentBranchName);

    return (
        <div className="asset-overview-tab">
            <div className="asset-header-card">
                <div className="asset-title-area">
                    <h3 className="asset-name">{assetData.assetname || "—"}</h3>
                    <div className="asset-meta-row">
                        <span className="asset-code-badge">{assetData.assetcode || "—"}</span>
                    </div>
                </div>
                {canEditAsset && onEditClick && (
                    <div className="asset-actions">
                        <button type="button" className="edit-asset-btn" onClick={onEditClick}>
                            <EditIcon fontSize="small" />
                            {translations.editasset}
                        </button>
                    </div>
                )}
            </div>

            <div className="asset-details-grid">
                <div className="detail-item">
                    <span className="detail-label">{translations.category}</span>
                    <span className="detail-value">{assetData.category || assetData.categoryname || "—"}</span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.serialnumber}</span>
                    <span className="detail-value">{assetData.serialnumber || "—"}</span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.branch}</span>
                    <span className="detail-value">{assetData.branchname || branchObj?.branchname || "—"}</span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.location}</span>
                    <span className="detail-value">{assetData.location || "—"}</span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.purchasecost}</span>
                    <span className="detail-value text-primary-color font-semibold">
                        {formattedCost}
                        {hasDifferentOriginalBranch && (
                            <span className="original-branch-note">
                                ({translations.purchasedat} {originalBranchName})
                            </span>
                        )}
                    </span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.purchasedate}</span>
                    <span className="detail-value">{assetData.purchasedate || "—"}</span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.warrantyexpiry}</span>
                    <span className="detail-value">
                        {assetData.warrantyexpiry ? (
                            <span className={new Date(assetData.warrantyexpiry) < new Date() ? 'text-danger-color' : ''}>
                                {assetData.warrantyexpiry}
                            </span>
                        ) : "—"}
                    </span>
                </div>
                <div className="detail-item">
                    <span className="detail-label">{translations.status}</span>
                    <span className="detail-value">
                        <span className={`badge-status ${assetData.status || 'in_use'}`}>
                            {statusTranslations[assetData.status] || assetData.status || "—"}
                        </span>
                    </span>
                </div>
            </div>

            {assetData.notes && (
                <div className="asset-notes-section">
                    <div className="notes-heading">{translations.notes}</div>
                    <p className="notes-content">{assetData.notes}</p>
                </div>
            )}
        </div>
    );
};

export default AssetOverviewTab;
