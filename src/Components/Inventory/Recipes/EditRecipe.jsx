import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import Dropdown from '../../Dropdown/Dropdown';
import "../../../Scss/Inventory/Recipes/addrecipe.scss";

const EditRecipe = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [menuItems, setMenuItems] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [allAddons, setAllAddons] = useState([]);
    const [formData, setFormData] = useState({
        itemid: "",
        itemname: "",
        status: true,
        ingredients: [],
        addonrecipes: []
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editrecipe) document.title = translations.editrecipe + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchMetaAndRecipe = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setIsLoading(true);
                const [menuRes, invRes, addRes, recipeRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Menu/GetItem_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetIngredients/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Menu/GetAddons_statustrue/${ownerId}`, {
                        headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Inventory/GetRecipe/${ownerId}/${id}`, {
                        headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                    })
                ]);

                const menuData = await menuRes.json();
                const invData = await invRes.json();
                const addData = await addRes.json();
                const recipeData = await recipeRes.json();

                let loadedMenuItems = [];
                if (menuRes.ok && Array.isArray(menuData)) {
                    loadedMenuItems = menuData;
                    setMenuItems(menuData);
                }
                if (invRes.ok && Array.isArray(invData)) setInventoryItems(invData);
                if (addRes.ok && Array.isArray(addData)) setAllAddons(addData);

                if (recipeRes.ok && recipeData) {
                    const found = recipeData;
                    if (found && (found.recipeid || found.itemid || found._id)) {
                        setFormData({
                            itemid: found.itemid ? Number(found.itemid) : "",
                            itemname: found.itemname || "",
                            status: found.status !== undefined ? Boolean(found.status) : true,
                            ingredients: (found.ingredients || []).map(i => ({
                                ingredientid: i.ingredientid ?? "",
                                ingredientname: i.ingredientname ?? "",
                                quantity: i.quantity ?? "",
                                baseunit: i.baseunit ?? ""
                            })),
                            addonrecipes: (found.addonrecipes || []).map(ar => ({
                                addonid: ar.addonid ? Number(ar.addonid) : "",
                                addonname: ar.addonname || "",
                                ingredients: (ar.ingredients || []).map(ai => ({
                                    ingredientid: ai.ingredientid ?? "",
                                    ingredientname: ai.ingredientname ?? "",
                                    quantity: ai.quantity ?? "",
                                    baseunit: ai.baseunit ?? ""
                                }))
                            }))
                        });

                        const itemFound = loadedMenuItems.find(m => Number(m.itemid) === Number(found.itemid));
                        if (!itemFound && found.itemid) {
                            try {
                                const singleItemRes = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetItem/${ownerId}/${found.itemid}`, {
                                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                                });
                                if (singleItemRes.ok) {
                                    const singleItemData = await singleItemRes.json();
                                    if (singleItemData && singleItemData.itemid) {
                                        setMenuItems(prev => [...prev, singleItemData]);
                                    }
                                }
                            } catch (e) {
                                console.error("Error fetching single item:", e);
                            }
                        }
                    }
                } else if (!recipeRes.ok) {
                    if (HandleUnauthorized(recipeData, logoutUser, navigate)) return;
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Recipe not found": translations.recipenotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[recipeData.message] || recipeData.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch (err) {
                console.error("Fetch metadata error:", err);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };
        fetchMetaAndRecipe();
    }, [id, ownerId, token, adminPanelBackendPath, navigate, logoutUser, translations]);

    const availableAddons = useMemo(() => {
        if (!formData.itemid) return [];
        const item = menuItems.find(m => Number(m.itemid) === Number(formData.itemid));
        if (!item || !Array.isArray(item.addons) || item.addons.length === 0) return [];

        return item.addons.map(addon => {
            const aId = typeof addon === "object" ? Number(addon.addonid ?? addon.id ?? addon._id) : Number(addon);
            const master = allAddons.find(a => Number(a.addonid) === aId);
            const name = (typeof addon === "object" && (addon.addonname || addon.name))
                ? (addon.addonname || addon.name)
                : (master ? master.addonname : `Add-on #${aId}`);
            return {
                addonid: aId,
                addonname: name
            };
        }).filter(a => a.addonid);
    }, [formData.itemid, menuItems, allAddons]);

    const handleMenuItemChange = (val) => {
        const numId = Number(val);
        if (numId === Number(formData.itemid)) return;
        const item = menuItems.find(m => Number(m.itemid) === numId);
        setFormData(prev => ({
            ...prev,
            itemid: numId,
            itemname: item ? item.itemname : "",
            addonrecipes: []
        }));
    };

    const getAddonOptionsForIndex = (currentIndex) => {
        const currentAddonId = Number(formData.addonrecipes[currentIndex]?.addonid);
        const otherSelectedIds = formData.addonrecipes
            .filter((_, idx) => idx !== currentIndex)
            .map(ar => Number(ar.addonid))
            .filter(Boolean);

        const list = [...availableAddons];
        if (currentAddonId && !list.some(a => Number(a.addonid) === currentAddonId)) {
            const saved = formData.addonrecipes[currentIndex];
            const master = allAddons.find(a => Number(a.addonid) === currentAddonId);
            const name = saved?.addonname || master?.addonname || `Add-on #${currentAddonId}`;
            list.push({ addonid: currentAddonId, addonname: name });
        }

        return list.filter(a => Number(a.addonid) === currentAddonId || !otherSelectedIds.includes(Number(a.addonid)));
    };

    const getIngredientOptionsForIndex = (currentIndex) => {
        const currentId = Number(formData.ingredients[currentIndex]?.ingredientid);
        const otherSelectedIds = formData.ingredients
            .filter((_, idx) => idx !== currentIndex)
            .map(ing => Number(ing.ingredientid))
            .filter(Boolean);

        return inventoryItems
            .filter(inv => {
                const id = Number(inv.ingredientid);
                return id === currentId || !otherSelectedIds.includes(id);
            })
            .map(inv => ({
                ...inv,
                displayLabel: `${inv.ingredientname || inv.itemname} (${inv.baseunit})`,
                itemId: inv.ingredientid
            }));
    };

    const getAddonIngredientOptionsForIndex = (addonIndex, currentIngIndex) => {
        const currentIngs = formData.addonrecipes[addonIndex]?.ingredients || [];
        const currentId = Number(currentIngs[currentIngIndex]?.ingredientid);
        const otherSelectedIds = currentIngs
            .filter((_, idx) => idx !== currentIngIndex)
            .map(ing => Number(ing.ingredientid))
            .filter(Boolean);

        return inventoryItems
            .filter(inv => {
                const id = Number(inv.ingredientid);
                return id === currentId || !otherSelectedIds.includes(id);
            })
            .map(inv => ({
                ...inv,
                displayLabel: `${inv.ingredientname || inv.itemname} (${inv.baseunit})`,
                itemId: inv.ingredientid
            }));
    };

    const handleIngredientChange = (index, field, value) => {
        setFormData(prev => {
            const nextIngredients = [...prev.ingredients];
            const updated = { ...nextIngredients[index], [field]: value };
            if (field === "ingredientid") {
                const numId = Number(value);
                const inv = inventoryItems.find(i => Number(i.ingredientid) === numId);
                updated.ingredientid = numId || "";
                updated.ingredientname = inv ? (inv.ingredientname || inv.itemname || "") : "";
                updated.baseunit = inv ? inv.baseunit : "";
            }
            nextIngredients[index] = updated;
            return { ...prev, ingredients: nextIngredients };
        });
    };

    const handleAddIngredientRow = () => {
        if (inventoryItems.length > 0 && formData.ingredients.length >= inventoryItems.length) {
            return;
        }
        setFormData(prev => ({
            ...prev,
            ingredients: [
                ...prev.ingredients,
                { ingredientid: "", ingredientname: "", quantity: "", baseunit: "" }
            ]
        }));
    };

    const handleRemoveIngredientRow = (index) => {
        setFormData(prev => ({
            ...prev,
            ingredients: prev.ingredients.filter((_, i) => i !== index)
        }));
    };

    const handleAddAddonSection = () => {
        const usedAddonIds = new Set(formData.addonrecipes.map(ar => Number(ar.addonid)).filter(Boolean));
        const nextAvailable = availableAddons.find(a => !usedAddonIds.has(Number(a.addonid)));

        setFormData(prev => ({
            ...prev,
            addonrecipes: [
                ...prev.addonrecipes,
                {
                    addonid: nextAvailable ? nextAvailable.addonid : "",
                    addonname: nextAvailable ? nextAvailable.addonname : "",
                    ingredients: [{ ingredientid: "", ingredientname: "", quantity: "", baseunit: "" }]
                }
            ]
        }));
    };

    const handleRemoveAddonSection = (idx) => {
        setFormData(prev => ({
            ...prev,
            addonrecipes: prev.addonrecipes.filter((_, i) => i !== idx)
        }));
    };

    const handleAddonChange = (addonIndex, addonIdVal) => {
        const numId = Number(addonIdVal);
        const options = getAddonOptionsForIndex(addonIndex);
        const ad = options.find(a => Number(a.addonid) === numId) || availableAddons.find(a => Number(a.addonid) === numId) || allAddons.find(a => Number(a.addonid) === numId);
        setFormData(prev => ({
            ...prev,
            addonrecipes: prev.addonrecipes.map((addon, aIdx) => {
                if (aIdx !== addonIndex) return addon;
                return {
                    ...addon,
                    addonid: numId || "",
                    addonname: ad ? ad.addonname : ""
                };
            })
        }));
    };

    const handleAddonIngredientChange = (addonIndex, ingIndex, field, val) => {
        setFormData(prev => ({
            ...prev,
            addonrecipes: prev.addonrecipes.map((addon, aIdx) => {
                if (aIdx !== addonIndex) return addon;
                const nextIngs = addon.ingredients.map((ing, iIdx) => {
                    if (iIdx !== ingIndex) return ing;
                    const updated = { ...ing, [field]: val };
                    if (field === "ingredientid") {
                        const numId = Number(val);
                        const inv = inventoryItems.find(i => Number(i.ingredientid) === numId);
                        updated.ingredientid = numId || "";
                        updated.ingredientname = inv ? (inv.ingredientname || inv.itemname || "") : "";
                        updated.baseunit = inv ? inv.baseunit : "";
                    }
                    return updated;
                });
                return { ...addon, ingredients: nextIngs };
            })
        }));
    };

    const handleAddAddonIngredientRow = (addonIndex) => {
        const currentIngs = formData.addonrecipes[addonIndex]?.ingredients || [];
        if (inventoryItems.length > 0 && currentIngs.length >= inventoryItems.length) {
            return;
        }
        setFormData(prev => ({
            ...prev,
            addonrecipes: prev.addonrecipes.map((addon, aIdx) => {
                if (aIdx !== addonIndex) return addon;
                return {
                    ...addon,
                    ingredients: [
                        ...addon.ingredients,
                        { ingredientid: "", ingredientname: "", quantity: "", baseunit: "" }
                    ]
                };
            })
        }));
    };

    const handleRemoveAddonIngredientRow = (addonIndex, ingIndex) => {
        setFormData(prev => ({
            ...prev,
            addonrecipes: prev.addonrecipes.map((addon, aIdx) => {
                if (aIdx !== addonIndex) return addon;
                return {
                    ...addon,
                    ingredients: addon.ingredients.filter((_, i) => i !== ingIndex)
                };
            })
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.itemid) {
            setWarningMessage(translations.selectmenuitem);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const validIngredients = formData.ingredients.filter(ing => ing.ingredientid && Number(ing.quantity) > 0);
        if (validIngredients.length === 0) {
            setWarningMessage(translations.atleastoneingredientrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const hasInvalidIngredient = formData.ingredients.some(ing => !ing.ingredientid || !ing.quantity || Number(ing.quantity) <= 0);
        if (hasInvalidIngredient) {
            setWarningMessage(translations.allfieldsarerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const ingredientIds = formData.ingredients.map(i => Number(i.ingredientid)).filter(Boolean);
        if (new Set(ingredientIds).size !== ingredientIds.length) {
            setWarningMessage(translations.duplicateingredientsnotallowed);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (formData.addonrecipes.length > 0) {
            const hasInvalidAddon = formData.addonrecipes.some(ar =>
                !ar.addonid ||
                !ar.ingredients ||
                ar.ingredients.length === 0 ||
                ar.ingredients.some(ai => !ai.ingredientid || !ai.quantity || Number(ai.quantity) <= 0)
            );
            if (hasInvalidAddon) {
                setWarningMessage(translations.allfieldsarerequired);
                setShowWarning(true);
                setIsLoading(false);
                return;
            }

            for (const ar of formData.addonrecipes) {
                const addonIngIds = (ar.ingredients || []).map(ai => Number(ai.ingredientid)).filter(Boolean);
                if (new Set(addonIngIds).size !== addonIngIds.length) {
                    setWarningMessage(translations.duplicateingredientsnotallowed);
                    setShowWarning(true);
                    setIsLoading(false);
                    return;
                }
            }
        }

        const payload = {
            itemid: Number(formData.itemid),
            itemname: formData.itemname,
            status: Boolean(formData.status),
            ingredients: validIngredients.map(i => ({
                ingredientid: Number(i.ingredientid),
                ingredientname: i.ingredientname,
                quantity: Number(i.quantity),
                baseunit: i.baseunit
            })),
            addonrecipes: formData.addonrecipes
                .filter(ar => ar.addonid && ar.ingredients.some(ai => ai.ingredientid && Number(ai.quantity) > 0))
                .map(ar => ({
                    addonid: Number(ar.addonid),
                    addonname: ar.addonname,
                    ingredients: ar.ingredients.filter(ai => ai.ingredientid && Number(ai.quantity) > 0).map(ai => ({
                        ingredientid: Number(ai.ingredientid),
                        ingredientname: ai.ingredientname,
                        quantity: Number(ai.quantity),
                        baseunit: ai.baseunit
                    }))
                }))
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateRecipe/${ownerId}/${id}`, {
                method: "PUT",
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
                navigate('/Inventory/Recipes', { state: { message: translations.recipeupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Recipe not found": translations.recipenotfound,
                    "Item and at least one ingredient are required": translations.allfieldsarerequired,
                    "A recipe for this item already exists": translations.recipealreadyexists,
                    "Duplicate ingredients are not allowed": translations.duplicateingredientsnotallowed,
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

    const handleCancel = () => navigate('/Inventory/Recipes');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddRecipe-container">
                <div className="Addrecipe-container">
                    <h6 className="Addrecipe-headingname">{translations.editrecipe}</h6>
                    <div className="Addrecipe-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={8} />
                        ) : (
                            <form onSubmit={handleSubmit}>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="itemid">{translations.menuitem} *</label>
                                        <Dropdown
                                            options={menuItems}
                                            selectedValue={formData.itemid}
                                            onValueChange={handleMenuItemChange}
                                            labelKey="itemname"
                                            valueKey="itemid"
                                            placeholder={translations.selectmenuitem}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={Boolean(formData.status)}
                                                onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.checked }))}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Ingredients Section */}
                                <div className="recipe-items-container">
                                    <div className="recipe-items-header-bar">
                                        <label className="section-label">
                                            {translations.ingredientsbillofmaterials} *
                                        </label>
                                    </div>

                                    <div className="recipe-items-table">
                                        <div className="table-header">
                                            <div className="col-material">{translations.ingredient} *</div>
                                            <div className="col-quantity">{translations.quantity} *</div>
                                            <div className="col-unit">{translations.unit}</div>
                                            <div className="col-action"></div>
                                        </div>

                                        {formData.ingredients.map((ing, idx) => (
                                            <div key={idx} className="table-row">
                                                <div className="col-material">
                                                    <Dropdown
                                                        options={getIngredientOptionsForIndex(idx)}
                                                        selectedValue={ing.ingredientid}
                                                        onValueChange={(val) => handleIngredientChange(idx, "ingredientid", val)}
                                                        labelKey="displayLabel"
                                                        valueKey="itemId"
                                                        placeholder={translations.selectingredient}
                                                    />
                                                </div>
                                                <div className="col-quantity">
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        className="form-control"
                                                        placeholder={translations.quantity}
                                                        value={ing.quantity}
                                                        onChange={(e) => handleIngredientChange(idx, "quantity", e.target.value)}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-unit">
                                                    <input
                                                        type="text"
                                                        className="form-control"
                                                        value={ing.baseunit || "-"}
                                                        readOnly
                                                    />
                                                </div>
                                                <div className="col-action">
                                                    {formData.ingredients.length > 1 && (
                                                        <button
                                                            type="button"
                                                            className="delete-row-btn"
                                                            onClick={() => handleRemoveIngredientRow(idx)}
                                                            title={translations.delete}
                                                        >
                                                            <DeleteOutlineIcon fontSize="small" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <button
                                        type="button"
                                        className="add-ingredient-inline-btn"
                                        onClick={handleAddIngredientRow}
                                        disabled={inventoryItems.length > 0 && formData.ingredients.length >= inventoryItems.length}
                                    >
                                        <AddIcon fontSize="small" /> {translations.addingredient}
                                    </button>
                                </div>

                                {/* Addon Recipes Section */}
                                {(availableAddons.length > 0 || formData.addonrecipes.length > 0) && (
                                    <div className="addon-recipes-section">
                                        <div className="addon-recipes-header-bar">
                                            <label className="section-label">
                                                {translations.addonsrecipes} ({translations.optional})
                                            </label>
                                        </div>

                                        {formData.addonrecipes.map((ar, aIdx) => (
                                            <div key={aIdx} className="addon-recipe-card">
                                                <div className="addon-card-header">
                                                    <div className="addon-selector-wrap">
                                                        <label className="addon-field-label">
                                                            {translations.addonselect} *
                                                        </label>
                                                        <Dropdown
                                                            options={getAddonOptionsForIndex(aIdx)}
                                                            selectedValue={ar.addonid}
                                                            onValueChange={(val) => handleAddonChange(aIdx, val)}
                                                            labelKey="addonname"
                                                            valueKey="addonid"
                                                            placeholder={translations.addonselect}
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="delete-card-btn"
                                                        onClick={() => handleRemoveAddonSection(aIdx)}
                                                        title={translations.delete}
                                                    >
                                                        <DeleteOutlineIcon fontSize="small" />
                                                    </button>
                                                </div>

                                                <div className="recipe-items-table">
                                                    <div className="table-header">
                                                        <div className="col-material">{translations.ingredient} *</div>
                                                        <div className="col-quantity">{translations.quantity} *</div>
                                                        <div className="col-unit">{translations.unit}</div>
                                                        <div className="col-action"></div>
                                                    </div>

                                                    {ar.ingredients.map((aIng, aiIdx) => (
                                                        <div key={aiIdx} className="table-row">
                                                            <div className="col-material">
                                                                <Dropdown
                                                                    options={getAddonIngredientOptionsForIndex(aIdx, aiIdx)}
                                                                    selectedValue={aIng.ingredientid}
                                                                    onValueChange={(val) => handleAddonIngredientChange(aIdx, aiIdx, "ingredientid", val)}
                                                                    labelKey="displayLabel"
                                                                    valueKey="itemId"
                                                                    placeholder={translations.selectingredient}
                                                                />
                                                            </div>
                                                            <div className="col-quantity">
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    className="form-control"
                                                                    placeholder={translations.quantity}
                                                                    value={aIng.quantity}
                                                                    onChange={(e) => handleAddonIngredientChange(aIdx, aiIdx, "quantity", e.target.value)}
                                                                />
                                                            </div>
                                                            <div className="col-unit">
                                                                <input
                                                                    type="text"
                                                                    className="form-control"
                                                                    value={aIng.baseunit || "-"}
                                                                    readOnly
                                                                />
                                                            </div>
                                                            <div className="col-action">
                                                                {ar.ingredients.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        className="delete-row-btn"
                                                                        onClick={() => handleRemoveAddonIngredientRow(aIdx, aiIdx)}
                                                                        title={translations.delete}
                                                                    >
                                                                        <DeleteOutlineIcon fontSize="small" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <button
                                                    type="button"
                                                    className="add-ingredient-inline-btn"
                                                    onClick={() => handleAddAddonIngredientRow(aIdx)}
                                                    disabled={inventoryItems.length > 0 && ar.ingredients.length >= inventoryItems.length}
                                                >
                                                    <AddIcon fontSize="small" /> {translations.addingredient}
                                                </button>
                                            </div>
                                        ))}

                                        <div className="addon-recipes-footer-bar">
                                            <button
                                                type="button"
                                                className="addon-btn"
                                                onClick={handleAddAddonSection}
                                                disabled={availableAddons.length > 0 && formData.addonrecipes.length >= availableAddons.length}
                                            >
                                                <AddIcon fontSize="small" /> {translations.addaddonrecipe}
                                            </button>
                                        </div>
                                    </div>
                                )}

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

export default EditRecipe;