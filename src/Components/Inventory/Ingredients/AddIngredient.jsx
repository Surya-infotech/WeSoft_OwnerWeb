import { useEffect, useState, useRef } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { Tooltip, IconButton } from "@mui/material";
import { Add, Remove, DeleteOutline as DeleteOutlineIcon, Add as AddIcon } from "@mui/icons-material";
import Dropdown from '../../Dropdown/Dropdown';
import IngredientBarcodeFields from './IngredientBarcodeFields';
import { normalizeBarcodeCode } from '../../../utils/barcodeUtils';
import "../../../Scss/Inventory/Ingredients/addingredient.scss";

const AddIngredient = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const isSaveAndNextRef = useRef(false);
    const [savedIngredientId, setSavedIngredientId] = useState(null);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState("details");
    const [units, setUnits] = useState([]);
    const [branches, setBranches] = useState([]);
    const [dbCategories, setDbCategories] = useState([]);
    const [formData, setFormData] = useState({
        ingredientname: "",
        ingredientcode: "",
        barcode: "",
        barcodes: [],
        categoryid: "",
        category: "",
        unitid: "",
        baseunit: "",
        lowstockthreshold: 100,
        costperbaseunit: 0,
        initialstocks: [{
            branchid: "",
            branchname: "",
            businessid: "",
            businessname: "",
            currency: "",
            currencysymbol: "",
            currencyposition: "",
            decimal: "",
            thousandseparator: "",
            decimalseparator: "",
            currentstock: "",
            lowstockthreshold: "",
            costperbaseunit: ""
        }],
        conversions: [{ unitname: "", unitsymbol: "", conversionfactor: "" }]
    });

    const handleAddConversionRow = () => {
        setFormData(prev => ({
            ...prev,
            conversions: [
                ...(prev.conversions || []),
                { unitname: "", unitsymbol: "", conversionfactor: "" }
            ]
        }));
    };

    const handleRemoveConversionRow = (index) => {
        setFormData(prev => {
            const nextConversions = (prev.conversions || []).filter((_, idx) => idx !== index);
            return {
                ...prev,
                conversions: nextConversions.length > 0 ? nextConversions : [{ unitname: "", unitsymbol: "", conversionfactor: "" }]
            };
        });
    };

    const handleConversionChange = (index, field, value) => {
        setFormData(prev => {
            const nextConversions = [...(prev.conversions || [])];
            nextConversions[index] = { ...nextConversions[index], [field]: value };
            return { ...prev, conversions: nextConversions };
        });
    };

    const getConversionUnitOptionsForConv = (conv) => {
        let opts = (units || [])
            .filter(u => u.status !== false)
            .map(u => ({
                label: `${u.unitname} (${u.unitsymbol})`,
                value: u.unitsymbol,
                unitname: u.unitname,
                unitsymbol: u.unitsymbol,
                conversionfactor: u.conversionfactor
            }));

        if (formData.baseunit && !opts.some(o => o.value === formData.baseunit)) {
            const matchedBase = (units || []).find(u => u.unitsymbol === formData.baseunit);
            opts.unshift({
                label: matchedBase ? `${matchedBase.unitname} (${matchedBase.unitsymbol})` : formData.baseunit,
                value: formData.baseunit,
                unitname: matchedBase ? matchedBase.unitname : formData.baseunit,
                unitsymbol: formData.baseunit,
                conversionfactor: 1
            });
        }

        if (conv?.unitsymbol && !opts.some(o => o.value === conv.unitsymbol)) {
            opts.unshift({
                label: `${conv.unitname || conv.unitsymbol} (${conv.unitsymbol})`,
                value: conv.unitsymbol,
                unitname: conv.unitname || conv.unitsymbol,
                unitsymbol: conv.unitsymbol,
                conversionfactor: conv.conversionfactor || 1
            });
        }
        return opts;
    };

    const handleUnitSelectForConversion = (cIdx, selectedSymbol) => {
        const matched = (units || []).find(u => u.unitsymbol === selectedSymbol);
        setFormData(prev => {
            const next = [...(prev.conversions || [])];
            const current = next[cIdx] || {};
            next[cIdx] = {
                ...current,
                unitname: matched ? matched.unitname : (current.unitname || selectedSymbol),
                unitsymbol: selectedSymbol
            };
            return { ...prev, conversions: next };
        });
    };

    const categoryOptions = dbCategories.map(c => ({
        label: c.categoryname,
        value: c.categoryname,
        categoryid: c.categoryid
    }));

    const baseUnitOptions = (() => {
        if (!units || units.length === 0) return [];
        const activeUnits = units.filter(u => u.status !== false);
        const list = activeUnits.length > 0 ? activeUnits : units;
        return list.map(u => ({
            label: `${u.unitname} (${u.unitsymbol})`,
            value: u.unitsymbol,
            unitid: u.unitid
        }));
    })();

    const handleCategorySelect = (val) => {
        const found = dbCategories.find(c => c.categoryname === val || String(c.categoryid) === String(val));
        setFormData(prev => ({
            ...prev,
            category: found ? found.categoryname : val,
            categoryid: found ? found.categoryid : ""
        }));
    };

    const handleUnitSelect = (val) => {
        const found = units.find(u => u.unitsymbol === val || String(u.unitid) === String(val));
        setFormData(prev => ({
            ...prev,
            baseunit: found ? found.unitsymbol : val,
            unitid: found ? found.unitid : ""
        }));
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const branchOptions = branches.map(b => ({
        label: b.businessname ? `${b.branchname} (${b.businessname})` : b.branchname,
        value: b.branchid
    }));

    const hasValidConversion = (formData.conversions || []).some(
        c => c.unitsymbol && Number(c.conversionfactor) > 0
    );

    const isFirstTabValid = Boolean(
        formData.ingredientname &&
        formData.ingredientname.trim() &&
        formData.category &&
        formData.category.trim() &&
        formData.baseunit &&
        formData.baseunit.trim() &&
        hasValidConversion
    );

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (!isFirstTabValid && activeTab === "price") {
            setActiveTab("details");
        }
    }, [isFirstTabValid, activeTab]);

    useEffect(() => {
        if (translations.addingredient) document.title = translations.addingredient + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchMeta = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const [unitsRes, branchRes, categoryRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetUnits_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetInventoryCategories_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    })
                ]);
                const unitsData = await unitsRes.json();
                const branchData = await branchRes.json();
                const categoryData = await categoryRes.json();

                if (HandleUnauthorized(unitsData, logoutUser, navigate)) return;
                if (HandleUnauthorized(branchData, logoutUser, navigate)) return;
                if (HandleUnauthorized(categoryData, logoutUser, navigate)) return;

                if (unitsRes.ok && Array.isArray(unitsData)) {
                    setUnits(unitsData);
                    const activeUnits = unitsData.filter(u => u.status !== false);
                    const list = activeUnits.length > 0 ? activeUnits : unitsData;
                    if (list.length > 0) {
                        setFormData(prev => ({
                            ...prev,
                            baseunit: prev.baseunit && list.some(u => u.unitsymbol === prev.baseunit)
                                ? prev.baseunit
                                : list[0].unitsymbol,
                            unitid: prev.unitid && list.some(u => u.unitid === prev.unitid)
                                ? prev.unitid
                                : list[0].unitid
                        }));
                    }
                }
                if (categoryRes.ok && Array.isArray(categoryData)) {
                    setDbCategories(categoryData);
                    if (categoryData.length > 0) {
                        setFormData(prev => ({
                            ...prev,
                            category: prev.category || categoryData[0].categoryname,
                            categoryid: prev.categoryid || categoryData[0].categoryid
                        }));
                    }
                }
                if (branchRes.ok && Array.isArray(branchData)) {
                    setBranches(branchData);
                }
            } catch (err) {
                console.error("Fetch metadata error:", err);
            }
        };
        fetchMeta();
    }, [ownerId, token, adminPanelBackendPath]);

    const handleStockChange = (idx, field, val) => {
        setFormData(prev => {
            const nextStocks = [...prev.initialstocks];
            nextStocks[idx] = { ...nextStocks[idx], [field]: val };
            return { ...prev, initialstocks: nextStocks };
        });
    };

    const handleBranchSelect = (idx, newBranchId) => {
        if (!newBranchId) {
            setFormData(prev => {
                const nextStocks = [...prev.initialstocks];
                nextStocks[idx] = {
                    ...nextStocks[idx],
                    branchid: "",
                    branchname: "",
                    businessid: "",
                    businessname: "",
                    currency: "",
                    currencysymbol: "",
                    currencyposition: "",
                    decimal: "",
                    thousandseparator: "",
                    decimalseparator: ""
                };
                return { ...prev, initialstocks: nextStocks };
            });
            return;
        }
        const isAlreadySelected = formData.initialstocks.some((b, i) => i !== idx && String(b.branchid) === String(newBranchId));
        if (isAlreadySelected) {
            setWarningMessage(translations.branchalreadyselected);
            setShowWarning(true);
            return;
        }
        const bObj = branches.find(b => String(b.branchid) === String(newBranchId));
        if (bObj) {
            setFormData(prev => {
                const nextStocks = [...prev.initialstocks];
                nextStocks[idx] = {
                    ...nextStocks[idx],
                    branchid: bObj.branchid,
                    branchname: bObj.branchname,
                    businessid: bObj.businessid || "",
                    businessname: bObj.businessname || "",
                    currency: bObj.currency || "",
                    currencysymbol: bObj.currencysymbol || "",
                    currencyposition: bObj.currencyposition || "",
                    decimal: bObj.decimal != null ? bObj.decimal : "",
                    thousandseparator: bObj.thousandseparator || "",
                    decimalseparator: bObj.decimalseparator || ""
                };
                return { ...prev, initialstocks: nextStocks };
            });
        }
    };

    const addBranch = () => {
        const selectedIds = new Set(formData.initialstocks.filter(b => b.branchid).map(b => String(b.branchid)));
        if (branches.length > 0 && selectedIds.size >= branches.length) {
            setWarningMessage(translations.allbranchesadded);
            setShowWarning(true);
            return;
        }
        setFormData(prev => ({
            ...prev,
            initialstocks: [
                ...prev.initialstocks,
                {
                    branchid: "",
                    branchname: "",
                    businessid: "",
                    businessname: "",
                    currency: "",
                    currencysymbol: "",
                    currencyposition: "",
                    decimal: "",
                    thousandseparator: "",
                    decimalseparator: "",
                    currentstock: "",
                    lowstockthreshold: "",
                    costperbaseunit: ""
                }
            ]
        }));
    };

    const removeBranch = (index) => {
        setFormData(prev => {
            const filtered = prev.initialstocks.filter((_, i) => i !== index);
            return {
                ...prev,
                initialstocks: filtered.length > 0 ? filtered : [{
                    branchid: "",
                    branchname: "",
                    businessname: "",
                    currency: "",
                    currencysymbol: "",
                    currentstock: "",
                    lowstockthreshold: "",
                    costperbaseunit: ""
                }]
            };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        const validConversions = (formData.conversions || []).filter(
            c => c.unitsymbol && Number(c.conversionfactor) > 0
        );

        if (!formData.ingredientname.trim() || !formData.category || !formData.baseunit || validConversions.length === 0) {
            if (!formData.ingredientname.trim() || !formData.category || !formData.baseunit) {
                setWarningMessage(translations.allfieldsarerequired);
            } else {
                setWarningMessage(translations.unitconversionrequired);
            }
            setShowWarning(true);
            setIsLoading(false);
            setActiveTab("details");
            return;
        }

        try {
            const url = savedIngredientId
                ? `${adminPanelBackendPath}/Owner/Inventory/UpdateIngredient/${ownerId}/${savedIngredientId}`
                : `${adminPanelBackendPath}/Owner/Inventory/AddIngredient/${ownerId}`;
            const method = savedIngredientId ? "PUT" : "POST";

            const response = await fetch(url, {
                method: method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({
                    ingredientname: formData.ingredientname.trim(),
                    ingredientcode: formData.ingredientcode.trim(),
                    barcode: normalizeBarcodeCode(formData.barcode),
                    barcodes: (formData.barcodes || [])
                        .map(b => ({
                            code: normalizeBarcodeCode(b?.code),
                            label: normalizeBarcodeCode(b?.label),
                            unitSymbol: normalizeBarcodeCode(b?.unitSymbol || formData.baseunit),
                            conversionFactor: Number(b?.conversionFactor) > 0 ? Number(b.conversionFactor) : 1
                        }))
                        .filter(b => Boolean(b.code)),
                    categoryid: formData.categoryid,
                    category: formData.category,
                    unitid: formData.unitid,
                    baseunit: formData.baseunit,
                    conversions: (formData.conversions || [])
                        .filter(c => c.unitname && c.unitsymbol && Number(c.conversionfactor) > 0)
                        .map(c => ({
                            unitname: c.unitname.trim(),
                            unitsymbol: c.unitsymbol.trim(),
                            conversionfactor: Number(c.conversionfactor),
                            baseunit: formData.baseunit
                        })),
                    status: true
                })
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                const finalId = savedIngredientId || resData.item?._id || resData.item?.ingredientid;
                if (isSaveAndNextRef.current) {
                    if (finalId) setSavedIngredientId(finalId);
                    setActiveTab("price");
                } else {
                    navigate('/Inventory/Ingredients', {
                        state: {
                            message: savedIngredientId
                                ? (translations.inventoryitemupdatedsuccessfully)
                                : (translations.inventoryitemsavedsuccessfully)
                        }
                    });
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Ingredient not found": translations.ingredientnotfound,
                    "Ingredient name already exists": translations.ingredientnamealreadyexists,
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

    const saveBranchDetails = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!savedIngredientId) {
            setWarningMessage(translations.allfieldsarerequired);
            setShowWarning(true);
            setActiveTab("details");
            return;
        }

        for (const bs of formData.initialstocks) {
            if (!bs.branchid) {
                setWarningMessage(translations.branchselect);
                setShowWarning(true);
                return;
            }
        }

        setIsLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateIngredient/${ownerId}/${savedIngredientId}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({
                    branchstocks: formData.initialstocks.map(b => ({
                        branchid: Number(b.branchid),
                        businessid: b.businessid ? Number(b.businessid) : undefined,
                        branchname: b.branchname || "",
                        businessname: b.businessname || "",
                        currency: b.currency || "",
                        currencysymbol: b.currencysymbol || "",
                        currencyposition: b.currencyposition || "",
                        decimal: b.decimal !== undefined && b.decimal !== null && b.decimal !== "" ? Number(b.decimal) : undefined,
                        thousandseparator: b.thousandseparator || "",
                        decimalseparator: b.decimalseparator || "",
                        currentstock: Number(b.currentstock) || 0,
                        lowstockthreshold: b.lowstockthreshold !== "" && b.lowstockthreshold != null ? Number(b.lowstockthreshold) : 100,
                        costperbaseunit: Number(b.costperbaseunit) || 0
                    })),
                    status: true
                })
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Inventory/Ingredients', {
                    state: { message: translations.inventoryitemsavedsuccessfully }
                });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Ingredient not found": translations.ingredientnotfound,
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

    const handleCancel = () => navigate('/Inventory/Ingredients');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddIngredient-container AddItem-container">
                <div className="Addingredient-container Additem-container">
                    <h6 className="Addingredient-headingname Additem-headingname">{translations.addingredient}</h6>
                    <div className="horizontal-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "details"}
                            className={`tab-button ${activeTab === "details" ? "active" : ""}`}
                            onClick={() => setActiveTab("details")}
                        >
                            {translations.ingredientdetails || translations.itemdetails}
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "price"}
                            className={`tab-button ${activeTab === "price" ? "active" : ""}`}
                            onClick={() => {
                                if (isFirstTabValid) {
                                    setActiveTab("price");
                                }
                            }}
                            disabled={!isFirstTabValid}
                            title={!isFirstTabValid ? (translations.fillrequiredfields) : ""}
                        >
                            {translations.ingredientpricedetails || translations.itempricedetails || translations.branchdetails}
                        </button>
                    </div>

                    <div className="AddIngredient-form-container Additem-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={8} />
                        ) : (
                            <>
                                {activeTab === "details" ? (
                                    <form onSubmit={handleSubmit} autoComplete="off">
                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="ingredientname">{translations.ingredientname} *</label>
                                                <input
                                                    type="text"
                                                    id="ingredientname"
                                                    name="ingredientname"
                                                    className="form-control"
                                                    placeholder={translations.ingredientplaceholder}
                                                    value={formData.ingredientname}
                                                    onChange={handleInputChange}
                                                    required
                                                    autoFocus
                                                    autoComplete="off"
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="ingredientcode">{translations.ingredientcode}</label>
                                                <input
                                                    type="text"
                                                    id="ingredientcode"
                                                    name="ingredientcode"
                                                    className="form-control"
                                                    placeholder={translations.ingredientcodeplaceholder}
                                                    value={formData.ingredientcode}
                                                    onChange={handleInputChange}
                                                    autoComplete="off"
                                                />
                                            </div>
                                        </div>

                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="category">{translations.category} *</label>
                                                <Dropdown
                                                    options={categoryOptions}
                                                    selectedValue={formData.category}
                                                    onValueChange={handleCategorySelect}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.selectcategory}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="baseunit">{translations.baseunit} *</label>
                                                <Dropdown
                                                    options={baseUnitOptions}
                                                    selectedValue={formData.baseunit}
                                                    onValueChange={handleUnitSelect}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.selectbaseunit}
                                                />
                                            </div>
                                        </div>

                                        {/* Packaging & Unit Conversions Section */}
                                        <div className="conversions-items-container">
                                            <div className="conversions-items-header-bar">
                                                <label className="section-label">
                                                    {translations.packagingconversions} *
                                                </label>
                                            </div>

                                            {formData.conversions && formData.conversions.length > 0 && (
                                                <div className="conversions-items-table">
                                                    <div className="table-header">
                                                        <div className="col-unit">{translations.unit} *</div>
                                                        <div className="col-multiplier">{translations.conversionmultiplier} *</div>
                                                        <div className="col-formula">{translations.conversionformula}</div>
                                                        <div className="col-action"></div>
                                                    </div>

                                                    {formData.conversions.map((conv, cIdx) => (
                                                        <div key={cIdx} className="table-row">
                                                            <div className="col-unit">
                                                                <Dropdown
                                                                    options={getConversionUnitOptionsForConv(conv)}
                                                                    selectedValue={conv.unitsymbol}
                                                                    onValueChange={(val) => handleUnitSelectForConversion(cIdx, val)}
                                                                    labelKey="label"
                                                                    valueKey="value"
                                                                    placeholder={translations.selectunit || translations.unit}
                                                                />
                                                            </div>
                                                            <div className="col-multiplier">
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0.0001"
                                                                    className="form-control"
                                                                    placeholder={translations.conversionmultiplier}
                                                                    value={conv.conversionfactor}
                                                                    onChange={(e) => handleConversionChange(cIdx, "conversionfactor", e.target.value)}
                                                                    required
                                                                />
                                                            </div>
                                                            <div className="col-formula">
                                                                <input
                                                                    type="text"
                                                                    dir="ltr"
                                                                    className="form-control"
                                                                    value={
                                                                        conv.unitsymbol && conv.conversionfactor
                                                                            ? `1 ${conv.unitsymbol} = ${conv.conversionfactor} ${formData.baseunit || ""}`
                                                                            : (conv.unitsymbol ? `1 ${conv.unitsymbol} = ? ${formData.baseunit || ""}` : "-")
                                                                    }
                                                                    readOnly
                                                                />
                                                            </div>
                                                            <div className="col-action">
                                                                {formData.conversions.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        className="delete-row-btn"
                                                                        onClick={() => handleRemoveConversionRow(cIdx)}
                                                                        title={translations.delete}
                                                                    >
                                                                        <DeleteOutlineIcon fontSize="small" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            <button
                                                type="button"
                                                className="add-conversion-inline-btn"
                                                onClick={handleAddConversionRow}
                                                disabled={!formData.baseunit}
                                                title={!formData.baseunit ? (translations.selectbaseunitfirst) : ""}
                                            >
                                                <AddIcon fontSize="small" /> {translations.addconversionunit}
                                            </button>
                                        </div>

                                        <IngredientBarcodeFields
                                            ownerId={ownerId}
                                            ingredientCode={formData.ingredientcode}
                                            baseUnit={formData.baseunit}
                                            conversions={formData.conversions}
                                            barcode={formData.barcode}
                                            barcodes={formData.barcodes}
                                            onBarcodeChange={(val) => setFormData(prev => ({ ...prev, barcode: val }))}
                                            onBarcodesChange={(val) => setFormData(prev => ({ ...prev, barcodes: val }))}
                                            translations={translations}
                                        />

                                        <div className="button-group">
                                            <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                                {translations.cancel}
                                            </button>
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
                                                disabled={!isFirstTabValid || isLoading}
                                                onClick={() => { isSaveAndNextRef.current = true; }}
                                            >
                                                {translations.savenext}
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <form onSubmit={saveBranchDetails}>
                                        <div className="branch-pricing-section">
                                            {(!formData.initialstocks || formData.initialstocks.length === 0) ? (
                                                <p className="no-branches-msg">
                                                    {translations.nobranchesfound}
                                                </p>
                                            ) : (
                                                formData.initialstocks.map((bs, idx) => (
                                                    <div key={idx} className="branch-price-row">
                                                        <div className="form-row">
                                                            <div className="form-group">
                                                                <Dropdown
                                                                    label={translations.branchname}
                                                                    options={branchOptions}
                                                                    selectedValue={bs.branchid || ""}
                                                                    onValueChange={(val) => handleBranchSelect(idx, val)}
                                                                    labelKey="label"
                                                                    valueKey="value"
                                                                    placeholder={translations.branchselect}
                                                                />
                                                            </div>
                                                            <div className="form-group">
                                                                <label htmlFor={`stock-${idx}`}>
                                                                    {translations.openingstock} ({formData.baseunit || translations.unit})
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    id={`stock-${idx}`}
                                                                    className="form-control"
                                                                    placeholder="0"
                                                                    value={bs.currentstock !== undefined ? bs.currentstock : ""}
                                                                    onChange={(e) => handleStockChange(idx, "currentstock", e.target.value)}
                                                                />
                                                            </div>
                                                            <div className="branch-remove-placeholder" />
                                                        </div>
                                                        <div className="form-row tax-remove-row">
                                                            <div className="form-group">
                                                                <label htmlFor={`alert-${idx}`}>
                                                                    {translations.lowstockthreshold} ({formData.baseunit || translations.unit})
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    id={`alert-${idx}`}
                                                                    className="form-control"
                                                                    placeholder="100"
                                                                    value={bs.lowstockthreshold !== undefined ? bs.lowstockthreshold : ""}
                                                                    onChange={(e) => handleStockChange(idx, "lowstockthreshold", e.target.value)}
                                                                />
                                                            </div>
                                                            <div className="form-group">
                                                                <label htmlFor={`cost-${idx}`}>
                                                                    {translations.costperunit} {bs.currency && bs.currencysymbol ? `(${bs.currency} - ${bs.currencysymbol})` : ""}
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    step="0.0001"
                                                                    id={`cost-${idx}`}
                                                                    className="form-control"
                                                                    placeholder="0.00"
                                                                    value={bs.costperbaseunit !== undefined ? bs.costperbaseunit : ""}
                                                                    onChange={(e) => handleStockChange(idx, "costperbaseunit", e.target.value)}
                                                                />
                                                            </div>
                                                            {formData.initialstocks.length > 1 ? (
                                                                <Tooltip title={translations.removebranch} arrow>
                                                                    <IconButton className="branchbtn remove-btn" onClick={() => removeBranch(idx)}>
                                                                        <Remove />
                                                                    </IconButton>
                                                                </Tooltip>
                                                            ) : (
                                                                <div className="branch-remove-placeholder" />
                                                            )}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                            <div className="add-button-container">
                                                <Tooltip title={translations.addbranch} arrow>
                                                    <IconButton className="branchbtn add-btn" onClick={addBranch}>
                                                        <Add />
                                                    </IconButton>
                                                </Tooltip>
                                            </div>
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
                            </>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default AddIngredient;