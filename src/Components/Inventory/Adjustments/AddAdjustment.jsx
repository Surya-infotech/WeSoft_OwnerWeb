import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import "../../../Scss/Inventory/Adjustments/addadjustment.scss";

const AddAdjustment = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [branches, setBranches] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [formData, setFormData] = useState({
        branchid: "",
        branchname: "",
        ingredientid: "",
        ingredientname: "",
        adjustmenttype: "WASTAGE",
        quantity: "",
        baseunit: "g",
        reason: ""
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.recordadjustment) document.title = translations.recordadjustment + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchMeta = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setIsLoading(true);
                const [brRes, invRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetIngredients_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    })
                ]);
                const [brData, invData] = await Promise.all([
                    brRes.json(),
                    invRes.json()
                ]);

                if (HandleUnauthorized(brData, logoutUser, navigate)) return;
                if (HandleUnauthorized(invData, logoutUser, navigate)) return;

                if (brRes.ok && Array.isArray(brData)) setBranches(brData);
                if (invRes.ok && Array.isArray(invData)) setInventoryItems(invData);
            } catch (err) {
                console.error("Fetch metadata error:", err);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };
        fetchMeta();
    }, [ownerId, token, adminPanelBackendPath, logoutUser, navigate, translations]);

    const adjustmentTypeOptions = [
        { label: `${translations.wastage} (-)`, value: "WASTAGE" },
        { label: `${translations.expired} (-)`, value: "EXPIRED" },
        { label: `${translations.damaged} (-)`, value: "DAMAGE" },
        {
            label: (translations.countcorrectionadd).includes("(+)")
                ? (translations.countcorrectionadd)
                : `${translations.countcorrectionadd} (+)`,
            value: "COUNT_CORRECTION_ADD"
        },
        {
            label: (translations.countcorrectionsub).includes("(-)")
                ? (translations.countcorrectionsub)
                : `${translations.countcorrectionsub} (-)`,
            value: "COUNT_CORRECTION_SUB"
        }
    ];

    const handleBranchSelect = (val) => {
        const id = Number(val);
        const br = branches.find(b => b.branchid === id);
        setFormData(prev => ({ ...prev, branchid: id, branchname: br ? br.branchname : "" }));
    };

    const handleItemSelect = (val) => {
        const id = Number(val);
        const item = inventoryItems.find(i => (i.ingredientid) === id);
        setFormData(prev => ({
            ...prev,
            ingredientid: id,
            ingredientname: item ? (item.ingredientname || "") : "",
            baseunit: item ? item.baseunit : "g"
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.branchid || !formData.ingredientid || !formData.quantity) {
            setWarningMessage(translations.allfieldsarerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const payload = {
            branchid: Number(formData.branchid),
            branchname: formData.branchname,
            ingredientid: Number(formData.ingredientid),
            ingredientname: formData.ingredientname,
            adjustmenttype: formData.adjustmenttype,
            quantity: Number(formData.quantity),
            baseunit: formData.baseunit,
            reason: formData.reason,
            adjustedby: formData.adjustedby || ""
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/CreateAdjustment/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify(payload)
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Inventory/Adjustments', { state: { message: translations.adjustmentsavedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[resData.message] || resData.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/Inventory/Adjustments');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddAdjustment-container">
                <div className="Addadjustment-container">
                    <h6 className="Addadjustment-headingname">{translations.recordadjustment}</h6>
                    <div className="Addadjustment-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit}>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.branch} *</label>
                                        <Dropdown
                                            options={branches}
                                            selectedValue={formData.branchid}
                                            onValueChange={handleBranchSelect}
                                            labelKey="branchname"
                                            valueKey="branchid"
                                            placeholder={translations.selectbranch}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.ingredient} *</label>
                                        <Dropdown
                                            options={inventoryItems}
                                            selectedValue={formData.ingredientid}
                                            onValueChange={handleItemSelect}
                                            labelKey="ingredientname"
                                            valueKey="ingredientid"
                                            placeholder={translations.selectingredient}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.adjustmenttype} *</label>
                                        <Dropdown
                                            options={adjustmentTypeOptions}
                                            selectedValue={formData.adjustmenttype}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, adjustmenttype: val }))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.adjustmenttype}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.quantity} ({formData.baseunit}) *</label>
                                        <input
                                            type="number"
                                            step="any"
                                            min="0"
                                            placeholder={translations.quantityplaceholder}
                                            value={formData.quantity}
                                            onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>{translations.reasonnotes} *</label>
                                    <textarea
                                        rows={3}
                                        placeholder={translations.explainadjustmentreason}
                                        value={formData.reason}
                                        onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                                        required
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

export default AddAdjustment;
