import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import "../../../Scss/Inventory/Transfers/addtransfer.scss";

const AddTransfer = () => {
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
        frombranchid: "",
        frombranchname: "",
        tobranchid: "",
        tobranchname: "",
        notes: "",
        items: [
            { ingredientid: "", ingredientname: "", quantity: "", baseunit: "" }
        ]
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.newtransfer) document.title = translations.newtransfer + " | " + softwareName;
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

    const handleFromBranchSelect = (val) => {
        const id = Number(val);
        const br = branches.find(b => b.branchid === id);
        setFormData(prev => ({ ...prev, frombranchid: id, frombranchname: br ? br.branchname : "" }));
    };

    const handleToBranchSelect = (val) => {
        const id = Number(val);
        const br = branches.find(b => b.branchid === id);
        setFormData(prev => ({ ...prev, tobranchid: id, tobranchname: br ? br.branchname : "" }));
    };

    const getAvailableStock = (ingredientid, branchid) => {
        if (!branchid || !ingredientid) return null;
        const inv = inventoryItems.find(i => Number(i.ingredientid) === Number(ingredientid));
        if (!inv) return null;
        const bs = (inv.branchstocks || []).find(b => String(b.branchid) === String(branchid));
        return bs ? (Number(bs.currentstock) || 0) : 0;
    };

    const handleItemRowChange = (index, field, value) => {
        setFormData(prev => {
            const next = [...prev.items];
            const current = { ...next[index], [field]: value };
            if (field === "ingredientid") {
                const numId = Number(value);
                const inv = inventoryItems.find(i => Number(i.ingredientid) === numId);
                current.ingredientid = numId;
                current.ingredientname = inv ? (inv.ingredientname || inv.itemname || "") : "";
                current.baseunit = inv ? inv.baseunit : "";
            }
            next[index] = current;
            return { ...prev, items: next };
        });
    };

    const handleAddItemRow = () => {
        setFormData(prev => ({
            ...prev,
            items: [...prev.items, { ingredientid: "", ingredientname: "", quantity: "", baseunit: "" }]
        }));
    };

    const handleRemoveItemRow = (index) => {
        setFormData(prev => {
            if (prev.items.length <= 1) {
                return {
                    ...prev,
                    items: [{ ingredientid: "", ingredientname: "", quantity: "", baseunit: "" }]
                };
            }
            return {
                ...prev,
                items: prev.items.filter((_, idx) => idx !== index)
            };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.frombranchid || !formData.tobranchid) {
            setWarningMessage(translations.allfieldsarerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (formData.frombranchid === formData.tobranchid) {
            setWarningMessage(translations.transferbranchesmustdiffer);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const validItems = formData.items.filter(item => item.ingredientid && Number(item.quantity) > 0);
        if (validItems.length === 0) {
            setWarningMessage(translations.transferitemsrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        // Validate that no item exceeds available branch stock
        for (const item of formData.items) {
            if (!item.ingredientid) continue;
            const availableStock = getAvailableStock(item.ingredientid, formData.frombranchid);
            const qty = Number(item.quantity) || 0;
            const ingName = item.ingredientname || translations.ingredient;
            const branchName = formData.frombranchname || translations.selectedbranch;

            if (availableStock !== null && qty > availableStock) {
                setWarningMessage(
                    translations.cannottransfermorestock
                        .replace("{item}", ingName)
                        .replace("{branch}", branchName)
                        .replace("{available}", `${availableStock} ${item.baseunit || ""}`.trim())
                        .replace("{entered}", `${qty} ${item.baseunit || ""}`.trim())
                );
                setShowWarning(true);
                setIsLoading(false);
                return;
            }
        }

        const payload = {
            frombranchid: Number(formData.frombranchid),
            frombranchname: formData.frombranchname,
            tobranchid: Number(formData.tobranchid),
            tobranchname: formData.tobranchname,
            notes: formData.notes,
            items: validItems.map(i => ({
                ingredientid: Number(i.ingredientid),
                ingredientname: i.ingredientname,
                quantity: Number(i.quantity),
                baseunit: i.baseunit
            }))
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/CreateTransfer/${ownerId}`, {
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
                navigate('/Inventory/Transfers', { state: { message: translations.transfersavedsuccessfully } });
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

    const handleCancel = () => navigate('/Inventory/Transfers');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddTransfer-container">
                <div className="Addtransfer-container">
                    <h6 className="Addtransfer-headingname">{translations.newtransfer}</h6>
                    <div className="Addtransfer-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.frombranch} *</label>
                                        <Dropdown
                                            options={branches}
                                            selectedValue={formData.frombranchid}
                                            onValueChange={handleFromBranchSelect}
                                            labelKey="branchname"
                                            valueKey="branchid"
                                            placeholder={translations.selectsourcebranch}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.tobranch} *</label>
                                        <Dropdown
                                            options={branches}
                                            selectedValue={formData.tobranchid}
                                            onValueChange={handleToBranchSelect}
                                            labelKey="branchname"
                                            valueKey="branchid"
                                            placeholder={translations.selectdestinationbranch}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label htmlFor="notes">{translations.notes}</label>
                                        <input
                                            type="text"
                                            id="notes"
                                            name="notes"
                                            className="form-control"
                                            placeholder={translations.notesoptional}
                                            value={formData.notes}
                                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>

                                {/* Items Section */}
                                <div className="transfer-items-container">
                                    <div className="transfer-items-header-bar">
                                        <label className="section-label">
                                            {translations.itemstotransfer} *
                                        </label>
                                    </div>

                                    <div className="transfer-items-table">
                                        <div className="table-header">
                                            <div className="col-material">{translations.ingredient} *</div>
                                            <div className="col-quantity">{translations.quantity} *</div>
                                            <div className="col-unit">{translations.unit}</div>
                                            <div className="col-action"></div>
                                        </div>

                                        {formData.items.map((item, idx) => {
                                            const availableStock = getAvailableStock(item.ingredientid, formData.frombranchid);
                                            const qtyNum = item.quantity !== "" && item.quantity !== null && !isNaN(Number(item.quantity)) ? Number(item.quantity) : null;
                                            const isExceeded = availableStock !== null && qtyNum !== null && qtyNum > availableStock;

                                            return (
                                                <div key={idx} className="table-row">
                                                    <div className="col-material">
                                                        <Dropdown
                                                            options={inventoryItems.map(inv => ({
                                                                ...inv,
                                                                displayLabel: `${inv.ingredientname || inv.itemname} (${inv.baseunit})`,
                                                                itemId: inv.ingredientid
                                                            }))}
                                                            selectedValue={item.ingredientid}
                                                            onValueChange={(val) => handleItemRowChange(idx, "ingredientid", val)}
                                                            labelKey="displayLabel"
                                                            valueKey="itemId"
                                                            placeholder={translations.selectingredient}
                                                        />
                                                        {formData.frombranchid && item.ingredientid && availableStock !== null && (
                                                            <span className={`stock-info-tag ${availableStock <= 0 ? "out-of-stock" : ""}`}>
                                                                {availableStock <= 0
                                                                    ? (translations.outofstock)
                                                                    : `${translations.currentstock}: ${availableStock} ${item.baseunit || ""}`}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="col-quantity">
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            name="quantity"
                                                            className={`form-control ${isExceeded ? "input-error" : ""}`}
                                                            placeholder={translations.quantity}
                                                            value={item.quantity}
                                                            onChange={(e) => handleItemRowChange(idx, "quantity", e.target.value)}
                                                            required
                                                            autoComplete="off"
                                                        />
                                                        {availableStock !== null && (
                                                            <span className={`stock-indicator ${isExceeded ? "stock-indicator-error" : "stock-indicator-normal"}`}>
                                                                {isExceeded ? (
                                                                    <span>
                                                                        ⚠️ {translations.cannottransfermorethanstock} ({availableStock} {item.baseunit || ""})
                                                                    </span>
                                                                ) : (
                                                                    <span>
                                                                        {translations.currentstock}: {availableStock} {item.baseunit || ""}
                                                                    </span>
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="col-unit">
                                                        <input
                                                            type="text"
                                                            className="form-control"
                                                            value={item.baseunit || "-"}
                                                            readOnly
                                                            tabIndex="-1"
                                                        />
                                                    </div>
                                                    <div className="col-action">
                                                        {formData.items.length > 1 && (
                                                            <button
                                                                type="button"
                                                                className="delete-row-btn"
                                                                onClick={() => handleRemoveItemRow(idx)}
                                                                title={translations.delete}
                                                            >
                                                                <DeleteOutlineIcon fontSize="small" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <button
                                        type="button"
                                        className="add-item-inline-btn"
                                        onClick={handleAddItemRow}
                                    >
                                        <AddIcon fontSize="small" /> {translations.addingredient}
                                    </button>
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

export default AddTransfer;