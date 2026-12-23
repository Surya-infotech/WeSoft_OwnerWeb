import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import LocalPrintshopOutlinedIcon from '@mui/icons-material/LocalPrintshopOutlined';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import BarcodeLabelStudioModal from '../../../Pages/Custom/BarcodeLabelStudioModal';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import "../../../Scss/Inventory/Purchases/purchase.scss";

const PurchaseDetail = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [loading, setLoading] = useState(true);
    const [purchase, setPurchase] = useState(null);
    const [labelStudioOpen, setLabelStudioOpen] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.purchasedetails) document.title = translations.purchasedetails + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchDetail = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setLoading(true);
                const singleRes = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetPurchase/${ownerId}/${id}`, {
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                });
                const singleData = await singleRes.json();
                if (HandleUnauthorized(singleData, logoutUser, navigate)) return;
                if (singleRes.ok && singleData && !singleData.message) {
                    setPurchase(singleData);
                }
            } catch (err) {
                console.error("Fetch purchase detail error:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchDetail();
    }, [id, ownerId, token, adminPanelBackendPath, logoutUser, navigate]);

    if (loading) return <LoadingSpinner type="detail" />;
    if (!purchase) {
        return (
            <div className="Purchase-container">
                <div className="purchase-container">
                    <div className="purchase-header-top">
                        <h6 className="purchase-headingname">{translations.purchasedetails}</h6>
                        <button
                            type="button"
                            className="purchase-back"
                            onClick={() => navigate('/Inventory/Purchases')}
                        >
                            <ArrowBackIcon className="purchase-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>
                    <div className="purchase-form-container">
                        <p>{translations.nodatafound}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="Purchase-container">
            <div className="purchase-container">
                <div className="purchase-header-top">
                    <h6 className="purchase-headingname">{translations.purchasedetails}: {purchase.invoicenumber}</h6>
                    <div className="purchase-header-actions">
                        <button
                            type="button"
                            className="purchase-print-labels"
                            onClick={() => setLabelStudioOpen(true)}
                        >
                            <LocalPrintshopOutlinedIcon className="purchase-back-icon" aria-hidden />
                            {translations.printbatchlabels}
                        </button>
                        <button
                            type="button"
                            className="purchase-back"
                            onClick={() => navigate('/Inventory/Purchases')}
                        >
                            <ArrowBackIcon className="purchase-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>
                </div>
                <div className="purchase-form-container">
                    <div className="purchase-detail-meta-grid">
                        <div><strong>{translations.supplier}:</strong> {purchase.suppliername}</div>
                        <div><strong>{translations.branch}:</strong> {purchase.branchname}</div>
                        <div><strong>{translations.purchasedate}:</strong> {purchase.purchasedate}</div>
                        <div><strong>{translations.paymentstatus}:</strong> {purchase.paymentstatus}</div>
                        <div><strong>{translations.paymentmethod}:</strong> {purchase.paymentmethod}</div>
                        <div><strong>{translations.purchasegrandtotal}:</strong> {formatCurrencyFromDetails(purchase.totalamount, purchase)}</div>
                    </div>

                    <div className="tablediv">
                        <table className="purchasetable">
                            <thead>
                                <tr>
                                    <th>{translations.ingredient}</th>
                                    <th>{translations.purchaseqty}</th>
                                    <th>{translations.purchasedetailprice}{purchase.currencysymbol ? ` (${purchase.currencysymbol})` : ""}</th>
                                    <th>{translations.total}{purchase.currencysymbol ? ` (${purchase.currencysymbol})` : ""}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(purchase.items || []).map((item, idx) => (
                                    <tr key={idx}>
                                        <td className="font-semibold">{item.ingredientname}</td>
                                        <td>{item.purchaseqty} {item.purchaseunit}</td>
                                        <td>{formatCurrencyFromDetails(item.unitcost, purchase)}</td>
                                        <td className="font-bold">{formatCurrencyFromDetails(item.totalcost, purchase)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            <BarcodeLabelStudioModal
                open={labelStudioOpen}
                onClose={() => setLabelStudioOpen(false)}
                sourceType="purchase"
                purchaseId={purchase._id || purchase.purchaseid}
                branchId={purchase.branchid}
            />
        </div>
    );
};

export default PurchaseDetail;