import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/AssetList/addasset.scss";



const EditAsset = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { branches } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canEdit } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [categories, setCategories] = useState([]);
    const [originalData, setOriginalData] = useState(null);

    const [formData, setFormData] = useState({
        assetname: "",
        assetcode: "",
        serialnumber: "",
        categoryid: "",
        branchid: "",
        location: "",
        purchasecost: "",
        purchasedate: "",
        warrantyexpiry: "",
        status: "in_use",
        notes: ""
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editasset) document.title = translations.editasset + " | " + softwareName;
    }, [translations, softwareName]);

    const branchOptions = (branches || []).map(b => ({
        label: b.businessname ? `${b.branchname} (${b.businessname})` : (b.displayLabel || b.branchname),
        value: b.branchid
    }));

    const statusOptions = [
        { value: "in_use", label: translations.inuse },
        { value: "in_storage", label: translations.instorage },
        { value: "under_maintenance", label: translations.undermaintenance },
        { value: "under_repair", label: translations.underrepair },
        { value: "in_transit", label: translations.intransit },
        { value: "damaged", label: translations.damaged },
        { value: "disposed", label: translations.disposed }
    ];

    const purchaseBranchId = originalData?.originalbranchid || originalData?.branchid || formData.branchid;
    const purchaseBranchObj = (branches || []).find(b => String(b.branchid) === String(purchaseBranchId));
    const purchaseCurrency = originalData?.originalcurrency || originalData?.currency || purchaseBranchObj?.currency;
    const purchaseSymbol = originalData?.originalcurrencysymbol || originalData?.currencysymbol || purchaseBranchObj?.currencysymbol;

    const currencyLabel = purchaseCurrency && purchaseSymbol
        ? `(${purchaseCurrency} - ${purchaseSymbol})`
        : (purchaseCurrency ? `(${purchaseCurrency})` : (purchaseSymbol ? `(${purchaseSymbol})` : ""));

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        fetchCategories();
    }, [token, logoutUser, navigate, adminPanelBackendPath, ownerId]);

    const fetchCategories = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/GetAssetCategories_statustrue/${ownerId}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok && Array.isArray(data)) {
                setCategories(data);
            } else if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    useEffect(() => {
        if (!id) return;
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        const fetchAssetData = async () => {
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/EditAsset/${ownerId}/${id}`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok) {
                    setOriginalData(data);
                    setFormData({
                        assetname: data.assetname || "",
                        assetcode: data.assetcode || "",
                        serialnumber: data.serialnumber || "",
                        categoryid: data.categoryid || "",
                        branchid: data.branchid || "",
                        location: data.location || "",
                        purchasecost: data.purchasecost !== undefined && data.purchasecost !== null ? data.purchasecost : "",
                        purchasedate: data.purchasedate ? String(data.purchasedate).split("T")[0] : "",
                        warrantyexpiry: data.warrantyexpiry ? String(data.warrantyexpiry).split("T")[0] : "",
                        status: data.status || "in_use",
                        notes: data.notes || ""
                    });
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Asset not found": translations.assetnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };

        fetchAssetData();
    }, [id, token, logoutUser, navigate, adminPanelBackendPath, translations, ownerId]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!hasAssetAccess || !canEdit('asset')) {
            setWarningMessage(translations.permissiondenied);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.assetname || !formData.assetname.trim()) {
            setWarningMessage(translations.assetnamerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const selectedBranchObj = (branches || []).find(b => String(b.branchid) === String(formData.branchid));

        const assetData = {
            ...formData,
            currency: originalData?.originalcurrency || originalData?.currency || selectedBranchObj?.currency || "",
            currencysymbol: originalData?.originalcurrencysymbol || originalData?.currencysymbol || selectedBranchObj?.currencysymbol || "",
            currencyposition: originalData?.currencyposition || selectedBranchObj?.currencyposition || "before",
            decimal: originalData?.decimal !== undefined ? originalData.decimal : (selectedBranchObj?.decimal !== undefined ? selectedBranchObj.decimal : 2),
            thousandseparator: originalData?.thousandseparator || selectedBranchObj?.thousandseparator || ",",
            decimalseparator: originalData?.decimalseparator || selectedBranchObj?.decimalseparator || "."
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/UpdateAsset/${ownerId}/${id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify(assetData)
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Asset/Assets', { state: { message: translations.assetupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Asset not found": translations.assetnotfound,
                    "Branch not found": translations.branchnotfound,
                    "Server error updating asset": translations.servererror,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/Asset/Assets');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddAsset-container">
                <div className="Addasset-container">
                    <h6 className="Addasset-headingname">
                        {translations.editasset}
                    </h6>
                    <div className="Addasset-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="assetname">{translations.assetname} *</label>
                                        <input
                                            type="text"
                                            id="assetname"
                                            name="assetname"
                                            className="form-control"
                                            value={formData.assetname}
                                            onChange={handleChange}
                                            placeholder={translations.assetnameplaceholder}
                                            required
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="assetcode">{translations.assetcode}</label>
                                        <input
                                            type="text"
                                            id="assetcode"
                                            name="assetcode"
                                            className="form-control"
                                            value={formData.assetcode}
                                            onChange={handleChange}
                                            placeholder={translations.assetcodeplaceholder}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="serialnumber">{translations.serialnumber}</label>
                                        <input
                                            type="text"
                                            id="serialnumber"
                                            name="serialnumber"
                                            className="form-control"
                                            value={formData.serialnumber}
                                            onChange={handleChange}
                                            placeholder={translations.serialnumberplaceholder}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.category}
                                            options={categories}
                                            labelKey="categoryname"
                                            valueKey="categoryid"
                                            selectedValue={formData.categoryid}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, categoryid: val }))}
                                            placeholder={translations.selectcategory}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={`${translations.Branches} *`}
                                            options={branchOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.branchid}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, branchid: val }))}
                                            placeholder={translations.selectbranch}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="location">{translations.location}</label>
                                        <input
                                            type="text"
                                            id="location"
                                            name="location"
                                            className="form-control"
                                            value={formData.location}
                                            onChange={handleChange}
                                            placeholder={translations.locationplaceholder}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="purchasecost">{translations.purchasecost} {currencyLabel}</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            id="purchasecost"
                                            name="purchasecost"
                                            className="form-control"
                                            value={formData.purchasecost}
                                            onChange={handleChange}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="purchasedate">{translations.purchasedate}</label>
                                        <DatePicker
                                            id="purchasedate"
                                            name="purchasedate"
                                            selected={formData.purchasedate ? new Date(formData.purchasedate + "T00:00:00") : null}
                                            onChange={(date) => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    purchasedate: date ? new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().split('T')[0] : ""
                                                }));
                                            }}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selectpurchasedate}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="warrantyexpiry">{translations.warrantyexpiry}</label>
                                        <DatePicker
                                            id="warrantyexpiry"
                                            name="warrantyexpiry"
                                            selected={formData.warrantyexpiry ? new Date(formData.warrantyexpiry + "T00:00:00") : null}
                                            onChange={(date) => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    warrantyexpiry: date ? new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().split('T')[0] : ""
                                                }));
                                            }}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selectwarrantyexpiry}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.status}
                                            options={statusOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.status}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, status: val }))}
                                            placeholder={translations.selectstatus}
                                            showSearch={false}
                                        />
                                    </div>
                                </div>

                                <div className="form-group mb-4">
                                    <label htmlFor="notes">{translations.notes}</label>
                                    <textarea
                                        id="notes"
                                        name="notes"
                                        className="form-control"
                                        rows={3}
                                        value={formData.notes}
                                        onChange={handleChange}
                                        placeholder={translations.notesplaceholder}
                                    />
                                </div>

                                <div className="button-group">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>
                                        {translations.save}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default EditAsset;