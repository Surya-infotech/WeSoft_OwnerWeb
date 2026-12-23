import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { Tooltip, IconButton } from "@mui/material";
import { Add, Remove, DeleteOutline as DeleteOutlineIcon, Add as AddIcon } from "@mui/icons-material";
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import Dropdown from '../../Dropdown/Dropdown';
import IngredientBarcodeFields from './IngredientBarcodeFields';
import { normalizeBarcodeCode } from '../../../utils/barcodeUtils';
import "../../../Scss/Inventory/Ingredients/addingredient.scss";

const EditIngredient = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const isSaveAndNextRef = useRef(false);
    const isDataLoadedRef = useRef(false);
    const requestedTab = location.state?.activeTab;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState(requestedTab === "price" ? "price" : "details");
    const [status, setStatus] = useState(true);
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
        branchstocks: [{
            branchid: "",
            branchname: "",
            businessname: "",
            currency: "",
            currencysymbol: "",
            currentstock: "",
            lowstockthreshold: "",
            costperbaseunit: ""
        }],
        conversions: []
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

    const categoryOptions = (() => {
        let options = dbCategories.map(c => ({
            label: c.categoryname,
            value: c.categoryname,
            categoryid: c.categoryid
        }));
        if (formData.category && !options.some(o => o.value === formData.category)) {
            options = [{ label: formData.category, value: formData.category }, ...options];
        }
        return options;
    })();

    const handleCategorySelect = (val) => {
        const found = dbCategories.find(c => c.categoryname === val || String(c.categoryid) === String(val));
        setFormData(prev => ({
            ...prev,
            category: found ? found.categoryname : val,
            categoryid: found ? found.categoryid : ""
        }));
    };

    const baseUnitOptions = (() => {
        if (!units || units.length === 0) return [];
        const activeUnits = units.filter(u => u.status !== false);
        const list = activeUnits.length > 0 ? activeUnits : units;
        let options = list.map(u => ({
            label: `${u.unitname} (${u.unitsymbol})`,
            value: u.unitsymbol,
            unitid: u.unitid
        }));
        if (formData.baseunit && !options.some(o => o.value === formData.baseunit)) {
            const matchedUnit = units.find(u => u.unitsymbol === formData.baseunit);
            options = [{
                label: matchedUnit ? `${matchedUnit.unitname} (${matchedUnit.unitsymbol})` : formData.baseunit,
                value: formData.baseunit,
                unitid: matchedUnit ? matchedUnit.unitid : ""
            }, ...options];
        }
        return options;
    })();

    const handleUnitSelect = (val) => {
        const found = units.find(u => u.unitsymbol === val || String(u.unitid) === String(val));
        setFormData(prev => ({
            ...prev,
            baseunit: found ? found.unitsymbol : val,
            unitid: found ? found.unitid : ""
        }));
    };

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
        if (isDataLoadedRef.current && !isFirstTabValid && activeTab === "price") {
            setActiveTab("details");
        }
    }, [isFirstTabValid, activeTab]);

    useEffect(() => {
        if (translations.editrawmaterial) document.title = translations.editrawmaterial + " | " + softwareName;
    }, [translations, softwareName]);

    const branchOptions = branches.map(b => ({
        label: b.businessname ? `${b.branchname} (${b.businessname})` : b.branchname,
        value: b.branchid
    }));

    useEffect(() => {
        const fetchInitialData = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            setIsLoading(true);
            try {
                const [unitRes, branchRes, catRes, itemRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetUnits_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetInventoryCategories_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetIngredient/${ownerId}/${id}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    })
                ]);

                const [unitData, branchData, categoryData, itemData] = await Promise.all([
                    unitRes.json(),
                    branchRes.json(),
                    catRes.json(),
                    itemRes.json()
                ]);

                if (HandleUnauthorized(unitData, logoutUser, navigate)) return;
                if (HandleUnauthorized(branchData, logoutUser, navigate)) return;
                if (HandleUnauthorized(categoryData, logoutUser, navigate)) return;
                if (HandleUnauthorized(itemData, logoutUser, navigate)) return;

                if (unitRes.ok && Array.isArray(unitData)) setUnits(unitData);
                if (branchRes.ok && Array.isArray(branchData)) setBranches(branchData);
                if (catRes.ok && Array.isArray(categoryData)) setDbCategories(categoryData);

                if (itemRes.ok && itemData) {
                    const found = itemData;
                    let catId = found.categoryid || "";
                    if (!catId && Array.isArray(categoryData)) {
                        const matchedCat = categoryData.find(c => c.categoryname === found.category);
                        if (matchedCat) catId = matchedCat.categoryid;
                    }

                    let uId = found.unitid || "";
                    if (!uId && Array.isArray(unitData)) {
                        const matchedUnit = unitData.find(u => u.unitsymbol === (found.baseunit || ""));
                        if (matchedUnit) uId = matchedUnit.unitid;
                    }

                    setFormData({
                        ingredientname: found.ingredientname || found.itemname || "",
                        ingredientcode: found.ingredientcode || found.itemcode || "",
                        barcode: found.barcode || "",
                        barcodes: Array.isArray(found.barcodes)
                            ? found.barcodes.map(b => ({
                                code: b?.code || "",
                                label: b?.label || "",
                                unitSymbol: b?.unitSymbol || found.baseunit || "",
                                conversionFactor: Number(b?.conversionFactor) > 0 ? Number(b.conversionFactor) : 1
                            }))
                            : [],
                        categoryid: catId,
                        category: found.category || "",
                        unitid: uId,
                        baseunit: found.baseunit || "",
                        branchstocks: (found.branchstocks && found.branchstocks.length > 0)
                            ? found.branchstocks.map(bs => {
                                const bObj = (branchData || []).find(b => String(b.branchid) === String(bs.branchid));
                                return {
                                    ...bs,
                                    businessid: bs.businessid || (bObj ? bObj.businessid : ""),
                                    businessname: bs.businessname || (bObj ? bObj.businessname : ""),
                                    currency: bs.currency || (bObj ? bObj.currency : ""),
                                    currencysymbol: bs.currencysymbol || (bObj ? bObj.currencysymbol : ""),
                                    currencyposition: bs.currencyposition || (bObj ? bObj.currencyposition : ""),
                                    decimal: bs.decimal != null ? bs.decimal : (bObj ? bObj.decimal : ""),
                                    thousandseparator: bs.thousandseparator || (bObj ? bObj.thousandseparator : ""),
                                    decimalseparator: bs.decimalseparator || (bObj ? bObj.decimalseparator : "")
                                };
                            })
                            : [{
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
                        conversions: (Array.isArray(found.conversions) && found.conversions.length > 0)
                            ? found.conversions.map(c => ({
                                unitname: c.unitname || "",
                                unitsymbol: c.unitsymbol || "",
                                conversionfactor: c.conversionfactor || "",
                                baseunit: c.baseunit || found.baseunit || ""
                            }))
                            : [{ unitname: "", unitsymbol: "", conversionfactor: "" }]
                    });
                    setStatus(found.status !== undefined ? Boolean(found.status) : true);
                    isDataLoadedRef.current = true;
                    if (requestedTab === "price") {
                        setActiveTab("price");
                    }
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Ingredient not found": translations.ingredientnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[itemData.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };
        fetchInitialData();
    }, [id, ownerId, token, adminPanelBackendPath]);

    const handleStockChange = (idx, field, val) => {
        setFormData(prev => {
            const nextStocks = [...prev.branchstocks];
            nextStocks[idx] = { ...nextStocks[idx], [field]: val };
            return { ...prev, branchstocks: nextStocks };
        });
    };

    const handleBranchSelect = (idx, newBranchId) => {
        if (!newBranchId) {
            setFormData(prev => {
                const nextStocks = [...prev.branchstocks];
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
                return { ...prev, branchstocks: nextStocks };
            });
            return;
        }
        const isAlreadySelected = formData.branchstocks.some((b, i) => i !== idx && String(b.branchid) === String(newBranchId));
        if (isAlreadySelected) {
            setWarningMessage(translations.branchalreadyselected);
            setShowWarning(true);
            return;
        }
        const bObj = branches.find(b => String(b.branchid) === String(newBranchId));
        if (bObj) {
            setFormData(prev => {
                const nextStocks = [...prev.branchstocks];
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
                return { ...prev, branchstocks: nextStocks };
            });
        }
    };

    const addBranch = () => {
        const selectedIds = new Set(formData.branchstocks.filter(b => b.branchid).map(b => String(b.branchid)));
        if (branches.length > 0 && selectedIds.size >= branches.length) {
            setWarningMessage(translations.allbranchesadded);
            setShowWarning(true);
            return;
        }
        setFormData(prev => ({
            ...prev,
            branchstocks: [
                ...prev.branchstocks,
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
            const filtered = prev.branchstocks.filter((_, i) => i !== index);
            return {
                ...prev,
                branchstocks: filtered.length > 0 ? filtered : [{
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
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateIngredient/${ownerId}/${id}`, {
                method: "PUT",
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
                    status
                })
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                if (isSaveAndNextRef.current) {
                    setActiveTab("price");
                } else {
                    navigate('/Inventory/Ingredients', {
                        state: { message: translations.inventoryitemupdatedsuccessfully }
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

        for (const bs of formData.branchstocks) {
            if (!bs.branchid) {
                setWarningMessage(translations.branchselect);
                setShowWarning(true);
                return;
            }
        }

        setIsLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateIngredient/${ownerId}/${id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({
                    branchstocks: formData.branchstocks.map(b => ({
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
                    }))
                })
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Inventory/Ingredients', {
                    state: { message: translations.inventoryitemupdatedsuccessfully }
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
                    <h6 className="Addingredient-headingname Additem-headingname">{translations.editrawmaterial}</h6>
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

                    <div className="Addingredient-form-container Additem-form-container">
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
                                                    className="form-control"
                                                    value={formData.ingredientname}
                                                    onChange={(e) => setFormData({ ...formData, ingredientname: e.target.value })}
                                                    placeholder={translations.ingredientplaceholder || translations.rawmaterialplaceholder}
                                                    required
                                                    autoComplete="off"
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="ingredientcode">{translations.ingredientcode}</label>
                                                <input
                                                    type="text"
                                                    id="ingredientcode"
                                                    className="form-control"
                                                    value={formData.ingredientcode}
                                                    onChange={(e) => setFormData({ ...formData, ingredientcode: e.target.value })}
                                                    placeholder={translations.ingredientcodeplaceholder}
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

                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="status">{translations.status}</label>
                                                <CustomSwitch checked={status} onChange={(e) => setStatus(e.target.checked)} />
                                            </div>
                                            <div className="form-group"></div>
                                        </div>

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
                                            {(!formData.branchstocks || formData.branchstocks.length === 0) ? (
                                                <p className="no-branches-msg">
                                                    {translations.nobranchesfound}
                                                </p>
                                            ) : (
                                                formData.branchstocks.map((bs, idx) => (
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
                                                                <label htmlFor={`currentstock-${idx}`}>
                                                                    {translations.currentstock} ({formData.baseunit || translations.unit})
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    id={`currentstock-${idx}`}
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
                                                            {formData.branchstocks.length > 1 ? (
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

export default EditIngredient;