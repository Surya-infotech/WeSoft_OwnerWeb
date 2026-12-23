import { useEffect, useRef, useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/DealsBundles/adddealsbundles.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import MultiDropdown from '../../Dropdown/MultiDropdown';
import Dropdown from '../../Dropdown/Dropdown';
import { Add, Remove } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';
import DeleteButton from '../../../Pages/Custom/DeleteButton';

const AddDealsBundles = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, isManager } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [formData, setFormData] = useState({ dealsbundlesname: "", description: "", preparationtime: "", image: null });
    const [addons, setAddons] = useState([]);
    const [selectedAddons, setSelectedAddons] = useState([]);
    const [items, setItems] = useState([]);
    const [selectedItems, setSelectedItems] = useState([]);
    const [itemType, setItemType] = useState("Veg");
    const [bundleType, setBundleType] = useState("Combo");
    const [selectedMealSessions, setSelectedMealSessions] = useState([]);
    const [availability, setAvailability] = useState("Always");
    const [customStartDate, setCustomStartDate] = useState(null);
    const [customEndDate, setCustomEndDate] = useState(null);
    const [selectedWeeklyDays, setSelectedWeeklyDays] = useState([]);
    const [imagePreview, setImagePreview] = useState('/placeholder.png');
    const fileInputRef = useRef(null);
    const [isLoading, setIsLoading] = useState(false);

    // Tab states
    const [activeTab, setActiveTab] = useState("details"); // "details" or "price"
    const [dealsbundleId, setDealsbundleId] = useState(null);
    const [branches, setBranches] = useState([{ branchid: "", price: "", taxids: [] }]);
    const [branchname, setBranchname] = useState([]);
    const [taxList, setTaxList] = useState([]);
    const isSaveAndNextRef = useRef(false);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.adddealsbundles) document.title = translations.adddealsbundles + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        fetchAddons();
        fetchItems();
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
                if (isManager && result.length === 1) {
                    const single = result[0];
                    setBranches(prev => {
                        if (prev.length === 1 && !prev[0].branchid) {
                            return [{
                                branchid: single.branchid,
                                price: "",
                                taxids: [],
                                currencysymbol: single.currencysymbol,
                                currency: single.currency,
                                businessid: single.businessid,
                                countryname: single.countryname,
                                currencyposition: single.currencyposition,
                                decimal: single.decimal,
                                thousandseparator: single.thousandseparator,
                                decimalseparator: single.decimalseparator
                            }];
                        }
                        return prev;
                    });
                }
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

    const fetchItems = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetItem_statustrue/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) setItems(result);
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

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value.trimStart() });
    const handleAddonChange = (value) => setSelectedAddons(value.map(addon => ({ label: addon.label, value: addon.value })));
    const handleMealSessionsChange = (value) => setSelectedMealSessions(value.map(session => ({ label: session.label, value: session.value })));
    const handleItemChange = (value) => {
        setSelectedItems(prev => {
            return value.map(val => {
                const existing = prev.find(p => String(p.value) === String(val.value));
                if (existing) return existing;
                return {
                    label: val.label,
                    value: val.value,
                    quantity: 1,
                    isunlimited: bundleType === "Unlimited"
                };
            });
        });
    };

    const updateItemQuantity = (index, delta) => {
        setSelectedItems(prev => {
            const updated = [...prev];
            const currentQty = parseInt(updated[index].quantity, 10) || 1;
            const newQty = Math.max(1, currentQty + delta);
            updated[index] = { ...updated[index], quantity: newQty };
            return updated;
        });
    };

    const setItemQuantity = (index, value) => {
        const parsed = parseInt(value, 10);
        const qty = value === "" ? "" : (isNaN(parsed) ? 1 : Math.max(1, parsed));
        setSelectedItems(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], quantity: qty };
            return updated;
        });
    };

    const toggleItemUnlimited = (index, isUnlimited) => {
        setSelectedItems(prev => {
            const updated = [...prev];
            updated[index] = {
                ...updated[index],
                isunlimited: isUnlimited,
                quantity: updated[index].quantity || 1
            };
            return updated;
        });
    };

    const removeItem = (index) => {
        setSelectedItems(prev => prev.filter((_, i) => i !== index));
    };

    const handleItemTypeChange = (e) => setItemType(e.target.value);
    const handleBundleTypeChange = (e) => {
        const value = e.target.value;
        setBundleType(value);
        if (value !== "Unlimited") setSelectedMealSessions([]);
        setSelectedItems(prev => prev.map(item => ({
            ...item,
            isunlimited: value === "Unlimited" ? (item.isunlimited ?? true) : false,
            quantity: item.quantity || 1
        })));
    };
    const handleAvailabilityChange = (e) => {
        const value = e.target.value;
        setAvailability(value);
        if (value !== "Custom Date") {
            setCustomStartDate(null);
            setCustomEndDate(null);
        }
        if (value !== "Weekly") {
            setSelectedWeeklyDays([]);
        }
    };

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
            setFormData(prev => ({ ...prev, image: file }));
            setImagePreview(URL.createObjectURL(file));
        }
    };
    const handleUploadClick = () => fileInputRef.current?.click();
    const handleWeeklyDaysChange = (value) => setSelectedWeeklyDays(value.map(d => ({ label: d.label, value: d.value })));

    const weeklyDayOptions = [
        { id: "Monday", nameKey: "monday" },
        { id: "Tuesday", nameKey: "tuesday" },
        { id: "Wednesday", nameKey: "wednesday" },
        { id: "Thursday", nameKey: "thursday" },
        { id: "Friday", nameKey: "friday" },
        { id: "Saturday", nameKey: "saturday" },
        { id: "Sunday", nameKey: "sunday" },
    ].map(d => ({ label: translations[d.nameKey] || d.id, value: d.id }));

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
        const { dealsbundlesname, description, preparationtime, image } = formData;
        if (!dealsbundlesname?.trim() || !preparationtime?.trim()) {
            setWarningMessage(translations.dealsbundlesnameandpreparationtimerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }
        if (!dealsbundleId && !image) {
            setWarningMessage(translations.pleaseuploaddealsandbundleimage);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }
        if (!selectedItems?.length) {
            setWarningMessage(translations.pleaseselectatleastoneitem);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }
        for (const item of selectedItems) {
            if (bundleType === "Combo" || !item.isunlimited) {
                if (!item.quantity || parseInt(item.quantity, 10) < 1) {
                    setWarningMessage(`${translations.pleaseentervalidquantity} ${item.label}`);
                    setShowWarning(true);
                    setIsLoading(false);
                    return;
                }
            }
        }
        if (availability === "Custom Date" && (!customStartDate || !customEndDate)) {
            setWarningMessage(translations.pleaseselectstartandenddate);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }
        if (availability === "Weekly" && !selectedWeeklyDays?.length) {
            setWarningMessage(translations.pleaseselectatleastoneday);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }
        try {
            const data = new FormData();
            data.append("dealsbundlesname", dealsbundlesname.trim());
            data.append("description", description.trim());
            data.append("preparationtime", preparationtime.trim());
            data.append("itemtype", itemType);
            data.append("bundletype", bundleType);
            data.append("availability", availability);
            if (image) data.append("image", image);
            const itemsPayload = selectedItems.map(item => ({
                itemid: item.value,
                itemname: item.label,
                quantity: (bundleType === "Unlimited" && item.isunlimited) ? 1 : Math.max(1, parseInt(item.quantity, 10) || 1),
                isunlimited: bundleType === "Unlimited" ? Boolean(item.isunlimited) : false
            }));
            data.append("items", JSON.stringify(itemsPayload));
            selectedItems.forEach(item => data.append("itemids[]", item.value));
            selectedAddons.forEach(addon => data.append("addonids[]", addon.value));
            if (bundleType === "Unlimited" && selectedMealSessions?.length) {
                selectedMealSessions.forEach(s => data.append("mealsessions[]", s.value));
            }
            if (availability === "Custom Date") {
                data.append("startdate", customStartDate ? new Date(customStartDate).toISOString() : "");
                data.append("enddate", customEndDate ? new Date(customEndDate).toISOString() : "");
            }
            if (availability === "Weekly" && selectedWeeklyDays?.length) {
                selectedWeeklyDays.forEach(d => data.append("weeklydays[]", d.value));
            }

            const url = dealsbundleId
                ? `${adminPanelBackendPath}/Owner/Menu/UpdateDealsBundles/${ownerId}/${dealsbundleId}`
                : `${adminPanelBackendPath}/Owner/Menu/AddDealsBundles/${ownerId}`;
            const method = dealsbundleId ? "PUT" : "POST";

            const response = await fetch(url, {
                method: method,
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: data,
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                if (isSaveAndNextRef.current) {
                    const finalId = dealsbundleId || result.newDealsBundles?._id;
                    if (finalId) setDealsbundleId(finalId);
                    setActiveTab("price");
                } else {
                    navigate(`/Menu/DealsBundles`, { state: { message: dealsbundleId ? translations.updatedealsbundlessuccessfull : translations.adddealsbundlessuccessfull } });
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "All fields are required": translations.allfieldrequired,
                    "Deals & bundles name and Preparation Time are required": translations.dealsbundlesnameandpreparationtimerequired,
                    "Deals & Bundles name already exists for this bundle type": translations.dealsbundlesnamealreadyexists,
                    "One or more item are invalid or not found": translations.oneormoreiteminvalid,
                    "One or more addon are invalid or not found": translations.oneormoreaddoninvalid,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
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
        if (!dealsbundleId) {
            console.log("No saved deals/bundle ID to update branches.");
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
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/UpdateDealsBundlesBranches/${ownerId}/${dealsbundleId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ branches: branchesWithNames }),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(`/Menu/DealsBundles`, { state: { message: translations.updatebranchsuccessfull } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Deals & Bundles not found": translations.dealsbundlesnotfound,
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

    const handleCancel = () => navigate(`/Menu/DealsBundles`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddDealsBundles-container">
            <div className="Adddealsbundles-container">
                <h6 className="AddDealsBundles-headingname">{translations.adddealsbundles}</h6>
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
                        disabled={!dealsbundleId}
                    >
                        {translations.itempricedetails}
                    </button>
                </div>
                <div className="AddDealsBundles-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={8} />
                    ) : (
                        <>
                            {activeTab === "details" ? (
                                <form onSubmit={handleSubmit}>
                                    <div className="imageflex">
                                        <div className="formdiv">
                                            <div className="form-group">
                                                <label>{translations.dealsbundlesname}</label>
                                                <input
                                                    type="text"
                                                    name="dealsbundlesname"
                                                    autoComplete="off"
                                                    value={formData.dealsbundlesname}
                                                    onChange={handleInputChange}
                                                    placeholder={translations.dealsbundlesnameplaceholder}
                                                    className="form-control"
                                                    autoFocus
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label>{translations.description}</label>
                                                <textarea
                                                    name="description"
                                                    autoComplete="off"
                                                    value={formData.description}
                                                    onChange={handleInputChange}
                                                    placeholder={translations.descriptionplaceholder}
                                                    className="form-control"
                                                    rows={3}
                                                />
                                            </div>
                                        </div>
                                        <div className="imagediv">
                                            <div className="form-group">
                                                <div className="imgpreview">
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
                                                        name="dealsbundlesimage"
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
                                            <label>{translations.bundletype}</label>
                                            <div className="radio-group">
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="bundleType"
                                                        value="Combo"
                                                        checked={bundleType === "Combo"}
                                                        onChange={handleBundleTypeChange}
                                                    />
                                                    {translations.combo}
                                                </label>
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="bundleType"
                                                        value="Unlimited"
                                                        checked={bundleType === "Unlimited"}
                                                        onChange={handleBundleTypeChange}
                                                    />
                                                    {translations.unlimited}
                                                </label>
                                            </div>
                                        </div>
                                        <div className="form-group">
                                            <label>{translations.availability}</label>
                                            <div className="radio-group">
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="availability"
                                                        value="Always"
                                                        checked={availability === "Always"}
                                                        onChange={handleAvailabilityChange}
                                                    />
                                                    {translations.always}
                                                </label>
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="availability"
                                                        value="Custom Date"
                                                        checked={availability === "Custom Date"}
                                                        onChange={handleAvailabilityChange}
                                                    />
                                                    {translations.customdate}
                                                </label>
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="availability"
                                                        value="Weekly"
                                                        checked={availability === "Weekly"}
                                                        onChange={handleAvailabilityChange}
                                                    />
                                                    {translations.weekly}
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                    {availability === "Custom Date" && (
                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="customStartDate">{translations.startdate}</label>
                                                <DatePicker
                                                    id="customStartDate"
                                                    selected={customStartDate}
                                                    onChange={(date) => setCustomStartDate(date)}
                                                    dateFormat="dd/MM/yyyy"
                                                    placeholderText={translations.startdateplaceholder}
                                                    autoComplete="off"
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="customEndDate">{translations.enddate}</label>
                                                <DatePicker
                                                    id="customEndDate"
                                                    selected={customEndDate}
                                                    onChange={(date) => setCustomEndDate(date)}
                                                    dateFormat="dd/MM/yyyy"
                                                    placeholderText={translations.enddateplaceholder}
                                                    minDate={customStartDate}
                                                    autoComplete="off"
                                                />
                                            </div>
                                        </div>
                                    )}
                                    <div className="form-row">
                                        {availability === "Weekly" && (
                                            <div className="form-group">
                                                <MultiDropdown
                                                    label={translations.days}
                                                    options={weeklyDayOptions}
                                                    selectedValue={selectedWeeklyDays}
                                                    onValueChange={handleWeeklyDaysChange}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.selectdaysplaceholder}
                                                />
                                            </div>
                                        )}
                                        {bundleType === "Unlimited" && (
                                            <div className="form-group">
                                                <MultiDropdown
                                                    label={translations.mealssessions}
                                                    options={[
                                                        { label: translations.breakfast, value: "Breakfast" },
                                                        { label: translations.lunch, value: "Lunch" },
                                                        { label: translations.dinner, value: "Dinner" }
                                                    ]}
                                                    selectedValue={selectedMealSessions}
                                                    onValueChange={handleMealSessionsChange}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.mealssessionsselect}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label>{translations.preparationtime}</label>
                                            <input
                                                type="number"
                                                name="preparationtime"
                                                autoComplete="off"
                                                min="1"
                                                placeholder={translations.preparationtimepalceholder}
                                                value={formData.preparationtime}
                                                onChange={handleInputChange}
                                                className="form-control"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <MultiDropdown
                                                label={translations.itemname}
                                                options={items.map(item => ({ label: item.itemname, value: item.itemid ?? item._id }))}
                                                selectedValue={selectedItems}
                                                onValueChange={handleItemChange}
                                                labelKey="label"
                                                valueKey="value"
                                                placeholder={translations.itemselect}
                                            />
                                        </div>
                                    </div>
                                    {selectedItems.length > 0 && (
                                        <div className="bundle-items-config-section">
                                            <div className="bundle-items-header">
                                                <span className="bundle-items-title">
                                                    {translations.configureditems} ({selectedItems.length})
                                                </span>
                                            </div>
                                            <div className="bundle-items-table-wrapper">
                                                <table className="bundle-items-table">
                                                    <thead>
                                                        <tr>
                                                            <th className="th-item-name">{translations.itemname}</th>
                                                            {bundleType === "Unlimited" && (
                                                                <th className="th-serving-type">{translations.servingtype}</th>
                                                            )}
                                                            <th className="th-qty">
                                                                {bundleType === "Unlimited" ? (translations.maxquantity) : (translations.quantity)}
                                                            </th>
                                                            <th className="th-action">{translations.action}</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedItems.map((item, index) => (
                                                            <tr key={item.value || index}>
                                                                <td className="td-item-name">
                                                                    <span className="item-label-text">{item.label}</span>
                                                                </td>
                                                                {bundleType === "Unlimited" && (
                                                                    <td className="td-serving-type">
                                                                        <div className="serving-type-radios">
                                                                            <label className={`serving-type-badge ${item.isunlimited ? "active" : ""}`}>
                                                                                <input
                                                                                    type="radio"
                                                                                    name={`serving-type-${index}`}
                                                                                    checked={!!item.isunlimited}
                                                                                    onChange={() => toggleItemUnlimited(index, true)}
                                                                                />
                                                                                <span>{translations.unlimited} (∞)</span>
                                                                            </label>
                                                                            <label className={`serving-type-badge ${!item.isunlimited ? "active" : ""}`}>
                                                                                <input
                                                                                    type="radio"
                                                                                    name={`serving-type-${index}`}
                                                                                    checked={!item.isunlimited}
                                                                                    onChange={() => toggleItemUnlimited(index, false)}
                                                                                />
                                                                                <span>{translations.limited}</span>
                                                                            </label>
                                                                        </div>
                                                                    </td>
                                                                )}
                                                                <td className="td-qty">
                                                                    {bundleType === "Unlimited" && item.isunlimited ? (
                                                                        <span className="unlimited-badge">
                                                                            ∞ {translations.unlimited}
                                                                        </span>
                                                                    ) : (
                                                                        <div className="qty-stepper-control">
                                                                            <button
                                                                                type="button"
                                                                                className="qty-btn"
                                                                                onClick={() => updateItemQuantity(index, -1)}
                                                                                disabled={(item.quantity || 1) <= 1}
                                                                                aria-label={translations.decreasequantity}
                                                                            >
                                                                                <Remove fontSize="small" />
                                                                            </button>
                                                                            <input
                                                                                type="number"
                                                                                min="1"
                                                                                value={item.quantity === "" ? "" : (item.quantity ?? 1)}
                                                                                onChange={(e) => setItemQuantity(index, e.target.value)}
                                                                                onBlur={(e) => {
                                                                                    if (!e.target.value || parseInt(e.target.value, 10) < 1) {
                                                                                        setItemQuantity(index, 1);
                                                                                    }
                                                                                }}
                                                                                className="qty-input"
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                className="qty-btn"
                                                                                onClick={() => updateItemQuantity(index, 1)}
                                                                                aria-label={translations.increasequantity}
                                                                            >
                                                                                <Add fontSize="small" />
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="td-action">
                                                                    <div className="action-icons">
                                                                        <DeleteButton onClick={() => removeItem(index)} />
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                    <div className="form-row">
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
                                    <div className="button-group">
                                        <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel} disabled={isLoading}>{translations.cancel}</button>
                                        <button
                                            type="submit"
                                            className="btn btn-success submit-btn"
                                            disabled={isLoading}
                                            onClick={() => { isSaveAndNextRef.current = false; }}
                                        >
                                            {translations.save}
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn btn-primary next-btn"
                                            disabled={isLoading}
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
                                        {branches.length < branchname.length && (
                                            <div className="add-button-container">
                                                <Tooltip title={translations.addbranch} arrow>
                                                    <IconButton className="branchbtn add-btn" onClick={addBranch}>
                                                        <Add />
                                                    </IconButton>
                                                </Tooltip>
                                            </div>
                                        )}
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

export default AddDealsBundles;