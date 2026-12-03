import PhoneIcon from '@mui/icons-material/Phone';
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import "../../../Scss/Main/Branch/overviewtab.scss";

const OverviewTab = ({ onDataLoad }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [loading, setLoading] = useState(true);
    const [branchData, setBranchData] = useState(null);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchBranchDetails = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranch/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    setBranchData(data);
                    if (onDataLoad) {
                        onDataLoad(data);
                    }
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Branch not found": translations.branchnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || data.message);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchBranchDetails();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations, onDataLoad]);

    if (loading) {
        return <LoadingSpinner type="detail" />;
    }

    if (!branchData) {
        return (
            <>
                {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                <div className="no-data-message">
                    <p>{translations.nodatafound}</p>
                </div>
            </>
        );
    }

    const getCurrencyName = () => {
        // Use currency and currencysymbol directly from branchData if available
        if (branchData?.currency && branchData?.currencysymbol) {
            return `${branchData.currency} (${branchData.currencysymbol})`;
        }
        return '-';
    };

    const getOrderTypes = () => {
        if (!branchData?.ordertypes || !Array.isArray(branchData.ordertypes)) return [];
        return branchData.ordertypes
            .filter(ot => ot.isEnabled)
            .map(ot => {
                const typeName = ot.ordertypename;
                const translationsMap = {
                    'Delivery': translations.delivery,
                    'Pickup': translations.pickup,
                    'Takeaway': translations.takeaway,
                    'Dine-in': translations.dinein
                };
                return translationsMap[typeName] || typeName;
            });
    };

    const getJointAddress = () => {
        if (!branchData) return '-';
        const addressParts = [];

        if (branchData.address) addressParts.push(branchData.address);
        if (branchData.cityname) addressParts.push(branchData.cityname);
        if (branchData.statename) addressParts.push(branchData.statename);
        if (branchData.countryname) addressParts.push(branchData.countryname);

        const baseAddress = addressParts.join(', ');
        if (baseAddress && branchData.postalcode) {
            return `${baseAddress} - ${branchData.postalcode}.`;
        }
        if (baseAddress) return `${baseAddress}.`;
        if (branchData.postalcode) return branchData.postalcode;
        return '-';
    };

    const getTaxDisplayName = (tax) => {
        if (!tax || !tax.taxname) return '-';

        if (tax.price !== undefined && tax.taxtype) {
            let taxValue;
            if (tax.taxtype === 'percentage') {
                taxValue = `${tax.price}%`;
            } else {
                const currencyObj = tax.currencysymbol ? tax : branchData;
                const formattedAmount = formatCurrencyFromDetails(tax.price, currencyObj);
                const currencyCode = tax.currency || branchData?.currency;
                const codePrefix = currencyCode ? `${currencyCode} ` : '';
                taxValue = `${codePrefix}${formattedAmount}`;
            }
            return `${tax.taxname} (${taxValue})`;
        }

        return tax.taxname || '-';
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="branchoverview-card">
                <div className="branch-header-section">
                    <div className="branch-image-container">
                        <img src={branchData.imageUrl || '/placeholder.png'} alt={branchData.branchname} className="branch-overview-image" />
                    </div>
                    <div className="branch-title-section">
                        <h4 className="branch-name-title">{branchData.branchname}</h4>
                        {branchData.businessname && (
                            <p className="branch-business-title">{branchData.businessname}</p>
                        )}
                        <div className="branch-contact-info">
                            {branchData.phone && (
                                <p className="branch-mobile">
                                    <PhoneIcon className="contact-icon" />
                                    {branchData.phone}
                                </p>
                            )}
                        </div>
                    </div>
                    <span className={`status-badge ${branchData.status ? 'active' : 'inactive'}`}>
                        {branchData.status ? translations.active : translations.inactive}
                    </span>
                </div>

                <div className="branch-details-section">
                    <div className="details-grid">
                        <div className="detail-item">
                            <span className="detail-label">{translations.address}</span>
                            <span className="detail-value">{getJointAddress()}</span>
                        </div>
                        <div className="detail-item">
                            <span className="detail-label">{translations.currency}</span>
                            <span className="detail-value">{getCurrencyName()}</span>
                        </div>
                        <div className="detail-item">
                            <span className="detail-label">{translations.tablereservation}</span>
                            <span className={`detail-value ${branchData.tablereservation ? 'active' : 'inactive'}`}>
                                {branchData.tablereservation ? translations.on : translations.off}
                            </span>
                        </div>
                    </div>

                    {((branchData.taxes && branchData.taxes.length > 0) || getOrderTypes().length > 0) && (
                        <div className="detail-sections-row">
                            {branchData.taxes && branchData.taxes.length > 0 && (
                                <div className="detail-section">
                                    <h5 className="section-title">{translations.Taxes}</h5>
                                    <div className="tax-list">
                                        {branchData.taxes.map((tax, index) => (
                                            <span key={index} className="tax-badge">
                                                {getTaxDisplayName(tax)}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {getOrderTypes().length > 0 && (
                                <div className="detail-section">
                                    <h5 className="section-title">{translations.ordertype}</h5>
                                    <div className="order-types-list">
                                        {getOrderTypes().map((orderType, index) => (
                                            <span key={index} className="order-type-badge">
                                                {orderType}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

export default OverviewTab;