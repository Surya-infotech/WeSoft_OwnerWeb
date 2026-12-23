import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import "../../../Scss/Inventory/Purchases/addpurchase.scss";

const AddPurchase = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [branches, setBranches] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [units, setUnits] = useState([]);
    const [formData, setFormData] = useState({
        invoicenumber: "",
        purchasedate: new Date(),
        supplierid: "",
        suppliername: "",
        branchid: "",
        branchname: "",
        paymentstatus: "Paid",
        paymentmethod: "Cash",
        notes: "",
        items: [
            {
                ingredientid: "",
                ingredientname: "",
                purchaseunit: "",
                conversionfactor: 1,
                purchaseqty: "",
                baseunitqty: 0,
                unitcost: "",
                totalcost: 0
            }
        ]
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.newpurchaseentry) document.title = translations.newpurchaseentry + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchMeta = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setIsLoading(true);
                const [supRes, brRes, invRes, unitRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetSuppliers_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetIngredients_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetUnits_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                    })
                ]);

                const [supData, brData, invData, unitData] = await Promise.all([
                    supRes.json(),
                    brRes.json(),
                    invRes.json(),
                    unitRes.json()
                ]);

                if (HandleUnauthorized(supData, logoutUser, navigate)) return;
                if (HandleUnauthorized(brData, logoutUser, navigate)) return;
                if (HandleUnauthorized(invData, logoutUser, navigate)) return;
                if (HandleUnauthorized(unitData, logoutUser, navigate)) return;

                if (supRes.ok && Array.isArray(supData)) {
                    setSuppliers(supData);
                }
                if (brRes.ok && Array.isArray(brData)) {
                    setBranches(brData);
                    if (brData.length === 1) {
                        setFormData(prev => ({
                            ...prev,
                            branchid: prev.branchid || brData[0].branchid,
                            branchname: prev.branchname || brData[0].branchname
                        }));
                    }
                }
                if (invRes.ok && Array.isArray(invData)) {
                    setInventoryItems(invData);
                }
                if (unitRes.ok && Array.isArray(unitData)) {
                    setUnits(unitData);
                }
            } catch (err) {
                console.error("Fetch metadata error:", err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchMeta();
    }, [ownerId, token, adminPanelBackendPath, logoutUser, navigate]);

    useEffect(() => {
        const prefill = location.state?.prefillPurchase;
        if (!prefill) return;
        setFormData((prev) => ({
            ...prev,
            branchid: prefill.branchid || prev.branchid,
            branchname: prefill.branchname || prev.branchname,
            notes: prefill.notes || prev.notes,
            items: Array.isArray(prefill.items) && prefill.items.length > 0
                ? prefill.items.map((row) => ({
                    ingredientid: row.ingredientid || "",
                    ingredientname: row.ingredientname || "",
                    purchaseunit: row.purchaseunit || "",
                    conversionfactor: Number(row.conversionfactor) || 1,
                    purchaseqty: row.purchaseqty !== undefined ? String(row.purchaseqty) : "",
                    baseunitqty: Number(row.baseunitqty) || 0,
                    unitcost: row.unitcost !== undefined ? String(row.unitcost) : "",
                    totalcost: Number(row.totalcost) || 0,
                }))
                : prev.items,
        }));
        navigate(location.pathname, { replace: true, state: {} });
    }, [location.pathname, location.state, navigate]);

    const paymentStatusOptions = [
        { label: translations.paid, value: "Paid" },
        { label: translations.pending, value: "Pending" },
        { label: translations.partial, value: "Partial" }
    ];

    const paymentMethodOptions = [
        { label: translations.cash, value: "Cash" },
        { label: translations.banktransfer, value: "Bank Transfer" },
        { label: translations.upi, value: "UPI" },
        { label: translations.cheque, value: "Cheque" }
    ];


    const selectedBranch = branches.find(b => Number(b.branchid) === Number(formData.branchid));
    const currencySymbol = selectedBranch?.currencysymbol || "";
    const basePriceLabel = (translations.purchaseprice).replace(/\s*\([^)]*\)/, "").trim();

    const handleSupplierSelect = (val) => {
        const id = Number(val);
        const s = suppliers.find(sup => sup.supplierid === id);
        setFormData(prev => ({ ...prev, supplierid: id, suppliername: s ? s.suppliername : "" }));
    };

    const handleBranchSelect = (val) => {
        const id = Number(val);
        const br = branches.find(b => b.branchid === id);
        const decimals = br && br.decimal !== undefined && br.decimal !== null ? Number(br.decimal) : 2;
        const factor = Math.pow(10, decimals);

        setFormData(prev => ({
            ...prev,
            branchid: id,
            branchname: br ? br.branchname : "",
            items: prev.items.map(item => {
                const pQty = parseFloat(item.purchaseqty) || 0;
                const uCost = parseFloat(item.unitcost) || 0;
                return {
                    ...item,
                    totalcost: Math.round(pQty * uCost * factor) / factor
                };
            })
        }));
    };

    const getUnitOptionsForItem = (item) => {
        const itemId = Number(item?.ingredientid);
        const inv = inventoryItems.find(i => (i.ingredientid) === itemId);
        const options = [];
        const seenValues = new Set();

        // 1. Defined packaging / conversions for this ingredient
        if (inv && Array.isArray(inv.conversions) && inv.conversions.length > 0) {
            inv.conversions.forEach(c => {
                if (c.unitsymbol && Number(c.conversionfactor) > 0) {
                    const val = c.unitsymbol.trim();
                    const valKey = val.toLowerCase();
                    if (!seenValues.has(valKey)) {
                        seenValues.add(valKey);
                        options.push({
                            label: `${c.unitname || c.unitsymbol} (1 ${c.unitsymbol} = ${c.conversionfactor} ${inv.baseunit || ""})`,
                            value: val,
                            conversionfactor: Number(c.conversionfactor)
                        });
                    }
                }
            });
        }

        // 2. Base Unit of this ingredient (if not already included in conversions)
        if (inv && inv.baseunit) {
            const bVal = inv.baseunit.trim();
            const bKey = bVal.toLowerCase();
            if (!seenValues.has(bKey)) {
                seenValues.add(bKey);
                const matchedUnit = units.find(u => u.unitsymbol && u.unitsymbol.toLowerCase() === bKey);
                const uName = matchedUnit ? matchedUnit.unitname : bVal;
                options.push({
                    label: `${uName} (1 ${bVal} = 1 ${bVal})`,
                    value: bVal,
                    conversionfactor: 1
                });
            }
        }

        // When an ingredient is selected, show ONLY its conversion units
        if (inv) {
            return options;
        }

        // 3. Fallback to standard active units only when no ingredient is selected
        units.forEach(u => {
            if (u.unitsymbol) {
                const uVal = u.unitsymbol.trim();
                const uKey = uVal.toLowerCase();
                if (!seenValues.has(uKey)) {
                    seenValues.add(uKey);
                    options.push({
                        label: `${u.unitsymbol}`,
                        value: uVal,
                        conversionfactor: Number(u.conversionfactor) || 1
                    });
                }
            }
        });

        return options;
    };

    const handleItemRowChange = (index, field, value) => {
        setFormData(prev => {
            const nextItems = [...prev.items];
            const current = { ...nextItems[index], [field]: value };

            if (field === "ingredientid") {
                const numId = Number(value);
                const inv = inventoryItems.find(i => (i.ingredientid) === numId);
                current.ingredientid = numId;
                current.ingredientname = inv ? (inv.ingredientname || inv.itemname || "") : "";
                if (inv) {
                    const unitOpts = getUnitOptionsForItem({ ingredientid: numId });
                    if (unitOpts.length > 0) {
                        const baseMatch = unitOpts.find(o => o.value.toLowerCase() === (inv.baseunit || "").toLowerCase());
                        const chosen = baseMatch || unitOpts[0];
                        current.purchaseunit = chosen.value;
                        current.conversionfactor = chosen.conversionfactor || 1;
                    } else if (inv.baseunit) {
                        current.purchaseunit = inv.baseunit;
                        current.conversionfactor = 1;
                    }
                }
            }

            if (field === "purchaseunit") {
                const inv = inventoryItems.find(i => (i.ingredientid) === Number(current.ingredientid));
                let factor = 1;
                if (inv && Array.isArray(inv.conversions)) {
                    const convMatch = inv.conversions.find(c =>
                        (c.unitsymbol && c.unitsymbol.toLowerCase() === (value || "").toLowerCase()) ||
                        (c.unitname && c.unitname.toLowerCase() === (value || "").toLowerCase())
                    );
                    if (convMatch && Number(convMatch.conversionfactor) > 0) {
                        factor = Number(convMatch.conversionfactor);
                    }
                }
                if (factor === 1) {
                    const u = units.find(unit => unit.unitsymbol && unit.unitsymbol.toLowerCase() === (value || "").toLowerCase());
                    if (u && u.conversionfactor) factor = Number(u.conversionfactor);
                }
                current.conversionfactor = factor;
            }

            const pQty = parseFloat(current.purchaseqty) || 0;
            const factor = parseFloat(current.conversionfactor) || 1;
            const uCost = parseFloat(current.unitcost) || 0;

            const decPlaces = selectedBranch && selectedBranch.decimal !== undefined && selectedBranch.decimal !== null
                ? Number(selectedBranch.decimal)
                : 2;
            const roundFactor = Math.pow(10, decPlaces);

            current.baseunitqty = Math.round(pQty * factor * roundFactor) / roundFactor;
            current.totalcost = Math.round(pQty * uCost * roundFactor) / roundFactor;

            nextItems[index] = current;
            return { ...prev, items: nextItems };
        });
    };

    const handleAddItemRow = () => {
        setFormData(prev => ({
            ...prev,
            items: [
                ...prev.items,
                {
                    ingredientid: "",
                    ingredientname: "",
                    purchaseunit: "",
                    conversionfactor: 1,
                    purchaseqty: "",
                    baseunitqty: 0,
                    unitcost: "",
                    totalcost: 0
                }
            ]
        }));
    };

    const handleRemoveItemRow = (index) => {
        setFormData(prev => ({
            ...prev,
            items: prev.items.filter((_, idx) => idx !== index)
        }));
    };

    const totalInvoiceAmount = formData.items.reduce((sum, item) => sum + (parseFloat(item.totalcost) || 0), 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.invoicenumber || !formData.supplierid || !formData.branchid) {
            setWarningMessage(translations.allfieldsarerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const validItems = formData.items.filter(item =>
            (item.ingredientid) && Number(item.purchaseqty) > 0 && Number(item.unitcost) >= 0
        );

        if (validItems.length === 0) {
            setWarningMessage(translations.pleaseaddatleastonevalidpurchaseitem);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.purchasedate) {
            setWarningMessage(translations.pleaseselectpurchasedate);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        let formattedDate = "";
        if (formData.purchasedate instanceof Date && !isNaN(formData.purchasedate)) {
            const day = String(formData.purchasedate.getDate()).padStart(2, '0');
            const month = String(formData.purchasedate.getMonth() + 1).padStart(2, '0');
            const year = formData.purchasedate.getFullYear();
            formattedDate = `${day}/${month}/${year}`;
        } else {
            formattedDate = String(formData.purchasedate || "");
        }

        const payload = {
            invoicenumber: formData.invoicenumber,
            purchasedate: formattedDate,
            supplierid: Number(formData.supplierid),
            suppliername: formData.suppliername,
            branchid: Number(formData.branchid),
            branchname: formData.branchname,
            currency: selectedBranch?.currency || "",
            currencysymbol: selectedBranch?.currencysymbol || "",
            currencyposition: selectedBranch?.currencyposition || "",
            decimal: selectedBranch && selectedBranch.decimal !== undefined && selectedBranch.decimal !== null ? Number(selectedBranch.decimal) : 2,
            thousandseparator: selectedBranch?.thousandseparator || ",",
            decimalseparator: selectedBranch?.decimalseparator || ".",
            paymentstatus: formData.paymentstatus,
            paymentmethod: formData.paymentmethod,
            notes: formData.notes,
            totalamount: totalInvoiceAmount,
            items: validItems.map(i => ({
                ingredientid: Number(i.ingredientid),
                ingredientname: i.ingredientname,
                purchaseunit: i.purchaseunit || (inventoryItems.find(inv => (inv.ingredientid) === Number(i.ingredientid))?.baseunit) || "Unit",
                conversionfactor: Number(i.conversionfactor) || 1,
                purchaseqty: Number(i.purchaseqty),
                baseunitqty: Number(i.baseunitqty),
                unitcost: Number(i.unitcost),
                totalcost: Number(i.totalcost)
            }))
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/AddPurchase/${ownerId}`, {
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
                navigate('/Inventory/Purchases', { state: { message: translations.purchasesavedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Fiscal Year is Not found": translations.fiscalyearisnotfound,
                    "Invoice number, supplier, branch, and items are required": translations.allfieldsarerequired,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[resData.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/Inventory/Purchases');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddPurchase-container">
                <div className="Addpurchase-container">
                    <h6 className="Addpurchase-headingname">{translations.newpurchaseentry}</h6>
                    <div className="Addpurchase-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={8} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="invoicenumber">{translations.invoicenumber} *</label>
                                        <input
                                            type="text"
                                            id="invoicenumber"
                                            name="invoicenumber"
                                            className="form-control"
                                            value={formData.invoicenumber}
                                            onChange={(e) => setFormData({ ...formData, invoicenumber: e.target.value })}
                                            placeholder={translations.invoicenumberplaceholder}
                                            autoComplete="off"
                                            autoFocus
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="purchasedate">{translations.purchasedate} *</label>
                                        <DatePicker
                                            id="purchasedate"
                                            name="purchasedate"
                                            selected={formData.purchasedate ? (formData.purchasedate instanceof Date ? formData.purchasedate : new Date(formData.purchasedate)) : null}
                                            onChange={(date) => setFormData(prev => ({ ...prev, purchasedate: date }))}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selectpurchasedate}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.supplier} *</label>
                                        <Dropdown
                                            options={suppliers.filter(s => Boolean(s.status) === true)}
                                            selectedValue={formData.supplierid}
                                            onValueChange={handleSupplierSelect}
                                            labelKey="suppliername"
                                            valueKey="supplierid"
                                            placeholder={translations.selectsupplier}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.receivingbranch} *</label>
                                        <Dropdown
                                            options={branches}
                                            selectedValue={formData.branchid}
                                            onValueChange={handleBranchSelect}
                                            labelKey="branchname"
                                            valueKey="branchid"
                                            placeholder={translations.branchselect}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.paymentstatus}</label>
                                        <Dropdown
                                            options={paymentStatusOptions}
                                            selectedValue={formData.paymentstatus}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, paymentstatus: val }))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.paymentstatus}
                                            showSearch={false}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.paymentmethod}</label>
                                        <Dropdown
                                            options={paymentMethodOptions}
                                            selectedValue={formData.paymentmethod}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, paymentmethod: val }))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.paymentmethod}
                                            showSearch={false}
                                        />
                                    </div>
                                </div>

                                {/* Items Section */}
                                <div className="purchase-items-container">
                                    <div className="purchase-items-header-bar">
                                        <label className="section-label">
                                            {translations.purchaseditems} *
                                        </label>
                                    </div>

                                    <div className="purchase-items-table">
                                        <div className="table-header">
                                            <div className="col-material">{translations.ingredient} *</div>
                                            <div className="col-unit">{translations.unit}</div>
                                            <div className="col-qty">{translations.quantity} *</div>
                                            <div className="col-rate">{basePriceLabel}{currencySymbol ? ` (${currencySymbol})` : ""} *</div>
                                            <div className="col-total">{translations.total}</div>
                                            <div className="col-action"></div>
                                        </div>

                                        {formData.items.map((item, idx) => (
                                            <div key={idx} className="table-row">
                                                <div className="col-material">
                                                    <Dropdown
                                                        options={inventoryItems.filter(i => Boolean(i.status) === true).map(inv => ({
                                                            ...inv,
                                                            displayLabel: `${inv.ingredientname || inv.itemname}${inv.baseunit ? ` (${inv.baseunit})` : ""}`,
                                                            itemId: inv.ingredientid
                                                        }))}
                                                        selectedValue={item.ingredientid}
                                                        onValueChange={(val) => handleItemRowChange(idx, "ingredientid", val)}
                                                        labelKey="displayLabel"
                                                        valueKey="itemId"
                                                        placeholder={translations.selectingredient}
                                                    />
                                                </div>
                                                <div className="col-unit">
                                                    <Dropdown
                                                        options={getUnitOptionsForItem(item)}
                                                        selectedValue={item.purchaseunit}
                                                        onValueChange={(val) => handleItemRowChange(idx, "purchaseunit", val)}
                                                        labelKey="label"
                                                        valueKey="value"
                                                        placeholder={translations.unit}
                                                        showSearch={false}
                                                    />
                                                </div>
                                                <div className="col-qty">
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        className="form-control"
                                                        placeholder={translations.quantity}
                                                        value={item.purchaseqty}
                                                        onChange={(e) => handleItemRowChange(idx, "purchaseqty", e.target.value)}
                                                        autoComplete="off"
                                                        required
                                                    />
                                                    {item.conversionfactor && Number(item.conversionfactor) !== 1 && Number(item.purchaseqty) > 0 && (
                                                        <span className="conversion-hint">
                                                            = {item.baseunitqty} {inventoryItems.find(i => (i.ingredientid) === Number(item.ingredientid))?.baseunit || ""}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="col-rate">
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        className="form-control"
                                                        placeholder={translations.purchaseprice}
                                                        value={item.unitcost}
                                                        onChange={(e) => handleItemRowChange(idx, "unitcost", e.target.value)}
                                                        autoComplete="off"
                                                        required
                                                    />
                                                </div>
                                                <div className="col-total">
                                                    <span className="total-amount">
                                                        {selectedBranch
                                                            ? formatCurrencyFromDetails(item.totalcost || 0, selectedBranch)
                                                            : (item.totalcost || 0)}
                                                    </span>
                                                </div>
                                                <div className="col-action">
                                                    {formData.items.length > 1 && (
                                                        <button
                                                            type="button"
                                                            className="delete-row-btn"
                                                            onClick={() => handleRemoveItemRow(idx)}
                                                            title={translations.remove}
                                                        >
                                                            <DeleteOutlineIcon fontSize="medium" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}

                                        <div className="grand-total-row">
                                            <button
                                                type="button"
                                                className="add-ingredient-inline-btn"
                                                onClick={handleAddItemRow}
                                            >
                                                <AddIcon fontSize="small" /> {translations.additem}
                                            </button>
                                            <div className="grand-total-wrap">
                                                <span>{translations.grandtotal}: </span>
                                                <span className="grand-total-amount">
                                                    {selectedBranch
                                                        ? formatCurrencyFromDetails(totalInvoiceAmount, selectedBranch)
                                                        : formatCurrencyFromDetails(totalInvoiceAmount, { currencysymbol: "", decimal: 2 })}
                                                </span>
                                            </div>
                                        </div>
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
                    </div>
                </div>
            </div>
        </>
    );
};

export default AddPurchase;