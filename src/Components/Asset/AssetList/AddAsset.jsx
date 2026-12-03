import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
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


const AddAsset = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { branches } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [categories, setCategories] = useState([]);

    const [formData, setFormData] = useState({
        assetname: "",
        assetcode: "",
        serialnumber: "",
        categoryid: "",
        branchid: branches && branches[0] ? branches[0].branchid : "",
        location: "",
        purchasecost: "",
        purchasedate: new Date().toISOString().split("T")[0],
        warrantyexpiry: "",
        status: "in_use",
        notes: ""
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addasset) document.title = translations.addasset + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!formData.branchid && branches && branches.length > 0) {
            setFormData(prev => ({
                ...prev,
                branchid: prev.branchid || branches[0].branchid
            }));
        }
    }, [branches]);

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

    const selectedBranchObj = (branches || []).find(b => String(b.branchid) === String(formData.branchid));
    const currencyLabel = selectedBranchObj?.currency && selectedBranchObj?.currencysymbol
        ? `(${selectedBranchObj.currency} - ${selectedBranchObj.currencysymbol})`
        : (selectedBranchObj?.currency ? `(${selectedBranchObj.currency})` : (selectedBranchObj?.currencysymbol ? `(${selectedBranchObj.currencysymbol})` : ""));

    useEffect(() => {
        const loadDependencies = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const catRes = await fetch(`${adminPanelBackendPath}/Owner/Asset/GetAssetCategories_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                });
                const catData = await catRes.json();
                if (HandleUnauthorized(catData, logoutUser, navigate)) return;
                if (catRes.ok && Array.isArray(catData)) {
                    setCategories(catData);
                } else if (!catRes.ok) {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[catData.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            }
        };

        loadDependencies();
    }, [ownerId, token, adminPanelBackendPath, logoutUser, navigate, translations]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!hasAssetAccess || !canAdd('asset')) {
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

        if (!formData.branchid) {
            setWarningMessage(translations.branchrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const payload = {
                ...formData,
                currency: selectedBranchObj?.currency || "",
                currencysymbol: selectedBranchObj?.currencysymbol || "",
                currencyposition: selectedBranchObj?.currencyposition || "before",
                decimal: selectedBranchObj?.decimal !== undefined ? selectedBranchObj.decimal : 2,
                thousandseparator: selectedBranchObj?.thousandseparator || ",",
                decimalseparator: selectedBranchObj?.decimalseparator || "."
            };

            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/AddAsset/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Asset/Assets', { state: { message: translations.assetcreatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Asset name is required": translations.assetnamerequired,
                    "Branch assignment is required": translations.branchrequired,
                    "Server error creating asset": translations.servererror,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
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
                        {translations.addasset}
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
                                            className="form-control"
                                            value={formData.assetname}
                                            onChange={(e) => setFormData({ ...formData, assetname: e.target.value })}
                                            placeholder={translations.assetnameplaceholder}
                                            autoFocus
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="assetcode">{translations.assetcode}</label>
                                        <input
                                            type="text"
                                            id="assetcode"
                                            className="form-control"
                                            value={formData.assetcode}
                                            onChange={(e) => setFormData({ ...formData, assetcode: e.target.value })}
                                            placeholder={translations.assetcodeplaceholder}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="serialnumber">{translations.serialnumber}</label>
                                        <input
                                            type="text"
                                            id="serialnumber"
                                            className="form-control"
                                            value={formData.serialnumber}
                                            onChange={(e) => setFormData({ ...formData, serialnumber: e.target.value })}
                                            placeholder={translations.serialnumberplaceholder}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.category}
                                            options={categories}
                                            labelKey="categoryname"
                                            valueKey="categoryid"
                                            selectedValue={formData.categoryid}
                                            onValueChange={(val) => setFormData({ ...formData, categoryid: val })}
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
                                            onValueChange={(val) => setFormData({ ...formData, branchid: val })}
                                            placeholder={translations.selectbranch}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="location">{translations.location}</label>
                                        <input
                                            type="text"
                                            id="location"
                                            className="form-control"
                                            value={formData.location}
                                            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                            placeholder={translations.locationplaceholder}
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
                                            className="form-control"
                                            value={formData.purchasecost}
                                            onChange={(e) => setFormData({ ...formData, purchasecost: e.target.value })}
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
                                            onValueChange={(val) => setFormData({ ...formData, status: val })}
                                            placeholder={translations.selectstatus}
                                            showSearch={false}
                                        />
                                    </div>
                                </div>

                                <div className="form-group mb-4">
                                    <label htmlFor="notes">{translations.notes}</label>
                                    <textarea
                                        id="notes"
                                        className="form-control"
                                        rows={3}
                                        value={formData.notes}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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

export default AddAsset;