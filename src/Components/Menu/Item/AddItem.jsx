import { useEffect, useRef, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/Item/additem.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import MultiDropdown from '../../Dropdown/MultiDropdown';
import Dropdown from '../../Dropdown/Dropdown';
import ItemBarcodeFields from './ItemBarcodeFields';
import { normalizeBarcodeCode } from '../../../utils/barcodeUtils';
import { Add, Remove } from '@mui/icons-material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { IconButton, Tooltip } from '@mui/material';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';

const AddItem = () => {
    const navigate = useNavigate();
    const { translations, language } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { hasAiAccess } = useSubscriptionModules();
    const { canView } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const [formData, setFormData] = useState({ itemName: "", description: "", preparationtime: "", sku: "", barcode: "", pricingMode: "fixed", weightUnit: "kg", scalePluCode: "", allowManualWeightEntry: true, image: null });
    const { itemName, description, preparationtime, sku, barcode, pricingMode, weightUnit, scalePluCode, allowManualWeightEntry } = formData;
    const [secondaryBarcodes, setSecondaryBarcodes] = useState([]);
    const [menuList, setMenuList] = useState([]);
    const [selectedMenu, setSelectedMenu] = useState("");
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState("");
    const [addons, setAddons] = useState([]);
    const [selectedAddons, setSelectedAddons] = useState([]);
    const [taxList, setTaxList] = useState([]);
    const [itemType, setItemType] = useState("Veg");
    const [imagePreview, setImagePreview] = useState('/placeholder.png');
    const fileInputRef = useRef(null);
    const [isLoading, setIsLoading] = useState(false);

    // Tab states
    const [activeTab, setActiveTab] = useState("details"); // "details" or "price"
    const [itemId, setItemId] = useState(null); // Track item ID once saved
    const [branches, setBranches] = useState([{ branchid: "", price: "", taxids: [] }]);
    const [branchname, setBranchname] = useState([]);
    const [isAiWriting, setIsAiWriting] = useState(false);
    const isSaveAndNextRef = useRef(false);

    const handleAiWriteDescription = async () => {
        if (!itemName.trim()) {
            setWarningMessage(translations.enteritemnamefirst);
            setShowWarning(true);
            return;
        }
        try {
            setIsAiWriting(true);
            const catObj = categories.find((c) => String(c.itemcategoryid) === String(selectedCategory));
            const menuObj = menuList.find((m) => String(m.menuid) === String(selectedMenu));
            const res = await fetch(`${adminPanelBackendPath}/Owner/AI/GenerateMenuContent/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({
                    itemName: itemName.trim(),
                    itemType,
                    categoryName: catObj?.itemcategoryname || "",
                    menuName: menuObj?.menuname || "",
                    preparationTime: preparationtime,
                    language: language || "English",
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data?.description) {
                setFormData((prev) => ({ ...prev, description: data.description }));
            } else {
                setWarningMessage(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsAiWriting(false);
        }
    };

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.additem) document.title = translations.additem + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        fetchMenus();
        fetchCategories();
        fetchAddons();
        fetchTaxes();
        fetchBranches();
    }, [token, ownerId, navigate, logoutUser, adminPanelBackendPath, translations]);

    const fetchBranches = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setBranchname(result);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const fetchTaxes = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/GetTaxes_statustrue/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) setTaxList(result);
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const fetchAddons = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetAddons_statustrue/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) setAddons(result);
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const fetchMenus = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetMenu_statustrue/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) setMenuList(result);
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const fetchCategories = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetCategories_statustrue/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) setCategories(result);
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const showWarningMessage = (message) => {
        setWarningMessage(message);
        setShowWarning(true);
    };

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value.trimStart() });

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const allowedExtensions = ['jpg', 'jpeg', 'png'];
            const fileExtension = file.name.split('.').pop().toLowerCase();

            if (!allowedExtensions.includes(fileExtension)) {
                setWarningMessage(translations.invalidfileextension);
                setShowWarning(true);
                e.target.value = '';
                return;
            }

            const maxSize = 10 * 1024 * 1024;
            if (file.size > maxSize) {
                setWarningMessage(translations.filesizetoolarge);
                setShowWarning(true);
                e.target.value = '';
                return;
            }

            setFormData({ ...formData, image: file });
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleUploadClick = () => fileInputRef.current.click();
    const handleAddonChange = (value) => setSelectedAddons(value.map(addon => ({ label: addon.label, value: addon.value })));
    const handleItemTypeChange = (e) => setItemType(e.target.value);

    const handleBranchChange = (index, field, value) => {
        if (field === "branchid" && value) {
            const isAlreadySelected = branches.some((b, i) => i !== index && String(b.branchid) === String(value));
            if (isAlreadySelected) {
                setWarningMessage(translations.branchalreadyselected);
                setShowWarning(true);
                return;
            }
        }
        setBranches(prevBranches => {
            const updatedBranches = [...prevBranches];
            updatedBranches[index][field] = value;
            if (field === "branchid") {
                const selectedBranch = branchname.find(branch => String(branch.branchid) === String(value));
                updatedBranches[index].taxids = [];
                updatedBranches[index].currencysymbol = selectedBranch ? selectedBranch.currencysymbol : "";
                updatedBranches[index].businessid = selectedBranch ? selectedBranch.businessid : "";
                updatedBranches[index].currency = selectedBranch ? selectedBranch.currency : "";
                updatedBranches[index].countryname = selectedBranch ? selectedBranch.countryname : "";
                updatedBranches[index].currencyposition = selectedBranch ? selectedBranch.currencyposition : "";
                updatedBranches[index].decimal = selectedBranch ? selectedBranch.decimal : "";
                updatedBranches[index].thousandseparator = selectedBranch ? selectedBranch.thousandseparator : "";
                updatedBranches[index].decimalseparator = selectedBranch ? selectedBranch.decimalseparator : "";
            }
            return updatedBranches;
        });
    };

    const addBranch = () => setBranches([...branches, { branchid: "", price: "", taxids: [], countryname: "", currencyposition: "", decimal: "", thousandseparator: "", decimalseparator: "" }]);
    const removeBranch = (index) => setBranches(prev => prev.filter((_, i) => i !== index));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!itemName || !description || !preparationtime || !selectedMenu || !selectedCategory) {
            showWarningMessage("Please fill all required fields");
            setIsLoading(false);
            return;
        }

        if (!itemId && !formData.image) {
            setWarningMessage(translations.pleaseuploaditemimage);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const data = new FormData();
            data.append("menuid", selectedMenu);
            data.append("itemcategoryid", selectedCategory);
            data.append("itemname", itemName);
            data.append("description", description);
            data.append("preparationtime", preparationtime);
            data.append("itemtype", itemType);
            data.append("sku", normalizeBarcodeCode(sku));
            data.append("barcode", normalizeBarcodeCode(barcode));
            data.append("pricingMode", pricingMode === "weight" ? "weight" : "fixed");
            data.append("weightUnit", weightUnit || "kg");
            data.append("scalePluCode", normalizeBarcodeCode(scalePluCode));
            data.append("allowManualWeightEntry", String(allowManualWeightEntry !== false));
            const cleanSecondary = (secondaryBarcodes || [])
                .map((s) => ({
                    code: normalizeBarcodeCode(s?.code),
                    label: normalizeBarcodeCode(s?.label),
                    packQty: Math.max(1, parseInt(s?.packQty, 10) || 1),
                }))
                .filter((s) => Boolean(s.code));
            data.append("secondaryBarcodes", JSON.stringify(cleanSecondary));
            selectedAddons.forEach(addon => data.append("addonids[]", addon.value));
            if (formData.image) data.append("image", formData.image);

            const url = itemId
                ? `${adminPanelBackendPath}/Owner/Menu/UpdateItem/${ownerId}/${itemId}`
                : `${adminPanelBackendPath}/Owner/Menu/AddItem/${ownerId}`;

            const method = itemId ? "PUT" : "POST";

            const response = await fetch(url, {
                method: method,
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: data,
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                if (isSaveAndNextRef.current) {
                    const finalId = itemId || result.newItem?._id;
                    if (finalId) setItemId(finalId);
                    setActiveTab("price");
                } else {
                    navigate(`/Menu/Item`, { state: { message: itemId ? translations.updateitemsuccessfull : translations.additemsuccessfull } });
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Menu not found": translations.menunotfound,
                    "Item Category not found": translations.itemcategorynotfound,
                    "Item name already exists": translations.itemnamealreadyexists,
                    "All fields are required": translations.allfieldrequired,
                    "Server error": translations.servererror
                };
                const fallbackMsg = (response.status === 409 || response.status === 400) && result?.message
                    ? result.message
                    : translations.servererror;
                setWarningMessage(errorMessages[result.message] || fallbackMsg);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const saveBranchDetails = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!itemId) {
            console.log("No saved item ID to update branches.");
            return;
        }

        for (const branch of branches) {
            if (!branch.branchid || !branch.price) {
                setWarningMessage(translations.pleaseselectabranchandsetpriceforallrows);
                setShowWarning(true);
                return;
            }
        }

        const branchesWithNames = branches.map(branch => {
            const found = branchname.find(b => b.branchid === branch.branchid || b.branchid === Number(branch.branchid));
            return {
                branchid: branch.branchid,
                price: Number(branch.price),
                businessid: found ? found.businessid : "",
                branchname: found ? found.branchname : "",
                currency: found ? found.currency : "",
                currencysymbol: found ? found.currencysymbol : "",
                currencyposition: found ? found.currencyposition : "",
                decimal: found ? found.decimal : "",
                thousandseparator: found ? found.thousandseparator : "",
                decimalseparator: found ? found.decimalseparator : "",
                taxes: (branch.taxids || []).map(taxId => {
                    const matchedTax = taxList.find(t => t.taxid === Number(taxId) || t.taxid === taxId);
                    return matchedTax ? {
                        taxid: matchedTax.taxid,
                        taxname: matchedTax.taxname,
                        taxtype: matchedTax.taxtype,
                        price: matchedTax.price,
                        taxcomputation: matchedTax.taxcomputation || "exclusive",
                        country: matchedTax.country
                    } : null;
                }).filter(Boolean),
            };
        });

        try {
            setIsLoading(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/updateBranches/${ownerId}/${itemId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ branches: branchesWithNames }),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(`/Menu/Item`, { state: { message: translations.updatebranchsuccessfull } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Item not found": translations.itemnotfound,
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

    const handleCancel = () => navigate(`/Menu/Item`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddItem-container">
            <div className="Additem-container">
                <h6 className="Additem-headingname">{translations.additem}</h6>
                <div className="horizontal-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "details"}
                        className={`tab-button ${activeTab === "details" ? "active" : ""}`}
                        onClick={() => setActiveTab("details")}
                    >
                        {translations.itemdetails}
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "price"}
                        className={`tab-button ${activeTab === "price" ? "active" : ""}`}
                        onClick={() => setActiveTab("price")}
                        disabled={!itemId}
                    >
                        {translations.itempricedetails}
                    </button>
                </div>
                <div className="Additem-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <>
                            {activeTab === "details" ? (
                                <form onSubmit={handleSubmit}>
                                    <div className='imageflex'>
                                        <div className='formdiv'>
                                            <div className="form-group">
                                                <label>{translations.itemname}</label>
                                                <input
                                                    type="text"
                                                    name="itemName"
                                                    autoComplete='off'
                                                    value={itemName}
                                                    autoFocus
                                                    required
                                                    onChange={handleInputChange}
                                                    placeholder={translations.itemnameplaceholder}
                                                    className="form-control"
                                                    onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <div className="d-flex align-items-center justify-content-between mb-1">
                                                    <label className="mb-0">{translations.description}</label>
                                                    {hasAiAccess && canView('aiCopilot') && (
                                                        <button
                                                            type="button"
                                                            className="ai-inline-helper-btn"
                                                            onClick={handleAiWriteDescription}
                                                            disabled={isAiWriting}
                                                        >
                                                            <AutoAwesomeIcon sx={{ fontSize: 14 }} />
                                                            {isAiWriting ? translations.writing : translations.aiwritedescription}
                                                        </button>
                                                    )}
                                                </div>
                                                <textarea
                                                    name="description"
                                                    autoComplete='off'
                                                    value={description}
                                                    onChange={handleInputChange}
                                                    placeholder={translations.descriptionplaceholder}
                                                    className="form-control"
                                                    rows={3}
                                                    onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                                ></textarea>
                                            </div>
                                        </div>
                                        <div className='imagediv'>
                                            <div className="form-group">
                                                <div className='imgpreview'>
                                                    {imagePreview && (
                                                        <div className="image-preview-container">
                                                            <img src={imagePreview} alt="Preview" className="image-preview" />
                                                        </div>
                                                    )}
                                                    <button type="button" className="btn btn-primary upload-btn" onClick={handleUploadClick}>
                                                        {translations.upload}
                                                    </button>
                                                    <input
                                                        type="file"
                                                        id="itemimage"
                                                        name="itemimage"
                                                        accept="image/*"
                                                        ref={fileInputRef}
                                                        onChange={handleImageChange}
                                                        className="file-input-hidden"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label>{translations.preparationtime}</label>
                                            <input
                                                type="number"
                                                name="preparationtime"
                                                autoComplete="off"
                                                required
                                                min="1"
                                                placeholder={translations.preparationtimepalceholder}
                                                value={preparationtime}
                                                onChange={handleInputChange}
                                                className="form-control"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <MultiDropdown
                                                label={translations.addonname}
                                                options={addons.map(addon => ({ label: addon.addonname, value: addon.addonid }))}
                                                selectedValue={selectedAddons}
                                                onValueChange={handleAddonChange}
                                                labelKey="label"
                                                valueKey="value"
                                                placeholder={translations.addonselect}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <Dropdown
                                                label={translations.itemcategoryname}
                                                options={categories.map(category => ({ ...category, label: category.itemcategoryname, }))}
                                                selectedValue={selectedCategory}
                                                onValueChange={(value) => setSelectedCategory(value)}
                                                labelKey="label"
                                                valueKey="itemcategoryid"
                                                placeholder={translations.itemcategoryselect}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <Dropdown
                                                label={translations.menuname}
                                                options={menuList.map(menu => ({ ...menu, label: menu.menuname, }))}
                                                selectedValue={selectedMenu}
                                                onValueChange={(value) => setSelectedMenu(value)}
                                                labelKey="label"
                                                valueKey="menuid"
                                                placeholder={translations.menuselect}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label>{translations.itemtype}</label>
                                            <div className="radio-group">
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="itemType"
                                                        value="Veg"
                                                        checked={itemType === "Veg"}
                                                        onChange={handleItemTypeChange}
                                                    />
                                                    <span className="radio-label-text">{translations.veg}</span>
                                                </label>
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="itemType"
                                                        value="Non-Veg"
                                                        checked={itemType === "Non-Veg"}
                                                        onChange={handleItemTypeChange}
                                                    />
                                                    <span className="radio-label-text">{translations.nonveg}</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    <ItemBarcodeFields
                                        ownerId={ownerId}
                                        sku={sku}
                                        barcode={barcode}
                                        secondaryBarcodes={secondaryBarcodes}
                                        pricingMode={pricingMode}
                                        weightUnit={weightUnit}
                                        scalePluCode={scalePluCode}
                                        allowManualWeightEntry={allowManualWeightEntry}
                                        onSkuChange={(val) => setFormData((prev) => ({ ...prev, sku: val }))}
                                        onBarcodeChange={(val) => setFormData((prev) => ({ ...prev, barcode: val }))}
                                        onSecondaryBarcodesChange={setSecondaryBarcodes}
                                        onPricingModeChange={(val) => setFormData((prev) => ({ ...prev, pricingMode: val }))}
                                        onWeightUnitChange={(val) => setFormData((prev) => ({ ...prev, weightUnit: val }))}
                                        onScalePluCodeChange={(val) => setFormData((prev) => ({ ...prev, scalePluCode: val }))}
                                        onAllowManualWeightChange={(val) => setFormData((prev) => ({ ...prev, allowManualWeightEntry: val }))}
                                        translations={translations}
                                    />

                                    <div className="button-group">
                                        <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>{translations.cancel}</button>
                                        <button
                                            type="submit"
                                            className="btn btn-success submit-btn"
                                            onClick={() => { isSaveAndNextRef.current = false; }}
                                        >
                                            {translations.save}
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn btn-primary next-btn"
                                            onClick={() => { isSaveAndNextRef.current = true; }}
                                        >
                                            {translations.savenext}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={saveBranchDetails}>
                                    <div className="branch-pricing-section">
                                        {branches.map((branch, index) => {
                                            const selectedBranchDetails = branchname.find(b => b.branchid === branch.branchid || b.branchid === Number(branch.branchid));
                                            const branchCountry = selectedBranchDetails ? selectedBranchDetails.countryname : "";
                                            const filteredTaxes = taxList.filter(tax => {
                                                if (!branchCountry) return false;
                                                const taxCountry = tax.country || "";
                                                return taxCountry.toLowerCase() === branchCountry.toLowerCase();
                                            });

                                            const formatTaxValue = (tax) => {
                                                if (!tax) return '';
                                                if (tax.taxtype === 'percentage') {
                                                    return `${tax.price}%`;
                                                }
                                                const currencyObj = tax.currencysymbol ? tax : selectedBranchDetails;
                                                const formattedAmount = formatCurrencyFromDetails(tax.price, currencyObj);
                                                const currencyCode = tax.currency || selectedBranchDetails?.currency;
                                                const codePrefix = currencyCode ? `${currencyCode} ` : '';
                                                return `${codePrefix}${formattedAmount}`;
                                            };

                                            return (
                                                <div key={index} className="branch-price-row">
                                                    <div className="form-row">
                                                        <div className="form-group">
                                                            <Dropdown
                                                                label={translations.branchname}
                                                                options={branchname?.map(b => ({
                                                                    label: `${b.branchname} (${b.businessname})`,
                                                                    value: b.branchid,
                                                                    currencysymbol: b.currencysymbol,
                                                                    businessid: b.businessid,
                                                                    currency: b.currency,
                                                                    countryname: b.countryname,
                                                                    currencyposition: b.currencyposition,
                                                                    decimal: b.decimal,
                                                                    thousandseparator: b.thousandseparator,
                                                                    decimalseparator: b.decimalseparator,
                                                                }))}
                                                                selectedValue={branches[index]?.branchid || ""}
                                                                onValueChange={(value) => handleBranchChange(index, 'branchid', value)}
                                                                labelKey="label"
                                                                valueKey="value"
                                                                placeholder={translations.branchselect}
                                                            />
                                                        </div>
                                                        <div className="form-group">
                                                            <label>
                                                                {translations.itemprice} {branches[index]?.currency && branches[index]?.currencysymbol && `(${branches[index].currency} - ${branches[index].currencysymbol})`}
                                                            </label>
                                                            <input
                                                                type="number"
                                                                name="price"
                                                                placeholder={translations.priceplaceholder}
                                                                value={branch.price}
                                                                onChange={(e) => handleBranchChange(index, 'price', e.target.value)}
                                                                required
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="form-row tax-remove-row">
                                                        <div className="form-group tax-group">
                                                            <MultiDropdown
                                                                label={translations.Taxes}
                                                                options={filteredTaxes.map(tax => {
                                                                    const taxValue = formatTaxValue(tax);
                                                                    const computationLabel = tax.taxcomputation ? ` (${translations[tax.taxcomputation] || tax.taxcomputation})` : '';
                                                                    return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
                                                                })}
                                                                selectedValue={(branches[index]?.taxids || []).map(taxId => {
                                                                    const matched = taxList.find(tax => tax.taxid === taxId || tax.taxid === Number(taxId));
                                                                    if (matched) {
                                                                        const taxValue = formatTaxValue(matched);
                                                                        const computationLabel = matched.taxcomputation ? ` (${translations[matched.taxcomputation] || matched.taxcomputation})` : '';
                                                                        return { label: `${matched.taxname} (${taxValue})${computationLabel}`, value: matched.taxid };
                                                                    }
                                                                    return { label: '', value: taxId };
                                                                })}
                                                                onValueChange={(selected) => handleBranchChange(index, 'taxids', selected.map(s => s.value))}
                                                                labelKey="label"
                                                                valueKey="value"
                                                                placeholder={translations.taxselect}
                                                            />
                                                        </div>
                                                        {branches.length > 1 ? (
                                                            <Tooltip title={translations.removebranch} arrow>
                                                                <IconButton className="branchbtn remove-btn" onClick={() => removeBranch(index)}>
                                                                    <Remove />
                                                                </IconButton>
                                                            </Tooltip>
                                                        ) : (
                                                            <div className="branch-remove-placeholder" />
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        <div className="add-button-container">
                                            <Tooltip title={translations.addbranch} arrow>
                                                <IconButton className="branchbtn add-btn" onClick={addBranch}>
                                                    <Add />
                                                </IconButton>
                                            </Tooltip>
                                        </div>
                                    </div>
                                    <div className="button-group">
                                        <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>{translations.cancel}</button>
                                        <button type="submit" className="btn btn-success submit-btn">{translations.save}</button>
                                    </div>
                                </form>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    </>);
};

export default AddItem;