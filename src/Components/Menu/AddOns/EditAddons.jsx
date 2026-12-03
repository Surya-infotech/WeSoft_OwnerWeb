import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/Addon/addaddon.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';
import { Add, Remove } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';
import usePermissions from '../../../Hooks/usePermissions';

const EditAddon = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { isManager } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [status, setStatus] = useState(false);
    const [formData, setFormData] = useState({ addonname: "" });
    const [isLoading, setIsLoading] = useState(false);

    // Tab states & branch states
    const [activeTab, setActiveTab] = useState(location.state?.activeTab || "details");
    const [branches, setBranches] = useState([{ branchid: "", price: "" }]);
    const [branchname, setBranchname] = useState([]);
    const isSaveAndNextRef = useRef(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editaddon) document.title = translations.editaddon + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state?.activeTab) {
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location, navigate]);

    useEffect(() => {
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        fetchBranches();
        fetchAddonDetails();
    }, [id, ownerId, token, navigate, logoutUser, adminPanelBackendPath]);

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
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const fetchAddonDetails = async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetAddon/${ownerId}/${id}`, {
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setFormData({ addonname: result.addonname });
                setStatus(result.status || false);
                if (result.branches && result.branches.length > 0) {
                    setBranches(result.branches.map(b => ({
                        branchid: b.branchid,
                        price: b.price,
                        currency: b.currency || "",
                        currencysymbol: b.currencysymbol || "",
                        businessid: b.businessid || "",
                        branchname: b.branchname || ""
                    })));
                } else {
                    setBranches([{ branchid: "", price: "" }]);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Add-Ons not found": translations.addonnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    // Update branches currency and details when branchname is fetched, and filter out unauthorized branches for managers
    useEffect(() => {
        if (branchname.length > 0 && branches.length > 0) {
            setBranches(prev => {
                const validBranchIds = new Set(branchname.map(br => String(br.branchid)));
                const filtered = isManager ? prev.filter(b => b.branchid && validBranchIds.has(String(b.branchid))) : prev;
                if (filtered.length === 0) {
                    const defaultBr = isManager && branchname.length === 1 ? branchname[0] : null;
                    return [{
                        branchid: defaultBr ? defaultBr.branchid : "",
                        price: "",
                        currency: defaultBr ? defaultBr.currency : "",
                        currencysymbol: defaultBr ? defaultBr.currencysymbol : "",
                        businessid: defaultBr ? defaultBr.businessid : "",
                        branchname: defaultBr ? defaultBr.branchname : ""
                    }];
                }
                return filtered.map(b => {
                    const matched = branchname.find(br => String(br.branchid) === String(b.branchid));
                    if (matched && (!b.currencysymbol || !b.currency || !b.branchname)) {
                        return {
                            ...b,
                            currencysymbol: matched.currencysymbol,
                            currency: matched.currency,
                            businessid: matched.businessid,
                            branchname: matched.branchname
                        };
                    }
                    return b;
                });
            });
        }
    }, [branchname, isManager]);

    const handleSwitchChange = (event) => setStatus(event.target.checked);
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value.trimStart() });
    };

    const handleBranchChange = (index, field, value) => {
        if (field === 'branchid' && value) {
            const isAlreadySelected = branches.some((b, i) => i !== index && String(b.branchid) === String(value));
            if (isAlreadySelected) {
                setWarningMessage(translations.branchalreadyselected);
                setShowWarning(true);
                return;
            }
        }
        const updatedBranches = [...branches];
        if (field === 'branchid') {
            const selectedBranch = branchname.find(b => String(b.branchid) === String(value));
            updatedBranches[index] = {
                ...updatedBranches[index],
                branchid: value,
                currency: selectedBranch ? selectedBranch.currency : "",
                currencysymbol: selectedBranch ? selectedBranch.currencysymbol : "",
                businessid: selectedBranch ? selectedBranch.businessid : "",
                branchname: selectedBranch ? selectedBranch.branchname : "",
            };
        } else {
            updatedBranches[index] = { ...updatedBranches[index], [field]: value };
        }
        setBranches(updatedBranches);
    };

    const addBranchRow = () => {
        setBranches([...branches, { branchid: "", price: "" }]);
    };

    const removeBranchRow = (index) => {
        if (branches.length === 1) return;
        const updatedBranches = branches.filter((_, i) => i !== index);
        setBranches(updatedBranches);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/EditAddon/${ownerId}/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ ...formData, status: status }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                if (isSaveAndNextRef.current) {
                    setActiveTab("price");
                } else {
                    navigate(`/Menu/AddOns`, { state: { message: translations.updateaddonsuccessfull } });
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Add-Ons name Already Exists": translations.addonnamealreadyexists,
                    "Add-Ons not found": translations.addonnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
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
            };
        });

        try {
            setIsLoading(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/updateAddonBranches/${ownerId}/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ branches: branchesWithNames }),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(`/Menu/AddOns`, { state: { message: translations.updateaddonsuccessfull } });
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate(`/Menu/AddOns`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddAddon-container">
            <div className="Addaddon-container">
                <h6 className="AddAddon-headingname">{translations.editaddon}</h6>
                <div className="horizontal-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "details"}
                        className={`tab-button ${activeTab === "details" ? "active" : ""}`}
                        onClick={() => setActiveTab("details")}
                    >
                        {translations.addondetails}
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "price"}
                        className={`tab-button ${activeTab === "price" ? "active" : ""}`}
                        onClick={() => setActiveTab("price")}
                    >
                        {translations.itempricedetails}
                    </button>
                </div>
                <div className="AddAddon-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        activeTab === "details" ? (
                            <form onSubmit={handleSubmit}>
                                <div className='form-row'>
                                    <div className="form-group">
                                        <label htmlFor="addonname">{translations.addonname}</label>
                                        <input
                                            type="text"
                                            id="addonname"
                                            name="addonname"
                                            autoComplete='off'
                                            placeholder={translations.addonplaceholder}
                                            required
                                            value={formData.addonname}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <CustomSwitch checked={status} onChange={handleSwitchChange} />
                                    </div>
                                </div>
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
                                    {branches.map((branch, index) => (
                                        <div key={index} className="branch-price-row">
                                            <div className="form-group">
                                                <Dropdown
                                                    label={translations.branchname}
                                                    options={branchname?.map(b => ({
                                                        label: `${b.branchname} (${b.businessname})`,
                                                        value: b.branchid,
                                                        currencysymbol: b.currencysymbol,
                                                        businessid: b.businessid,
                                                        currency: b.currency,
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
                                            {branches.length > 1 ? (
                                                <Tooltip title={translations.removebranch} arrow>
                                                    <IconButton className="branchbtn remove-btn" onClick={() => removeBranchRow(index)}>
                                                        <Remove />
                                                    </IconButton>
                                                </Tooltip>
                                            ) : (
                                                <div className="branch-remove-placeholder" />
                                            )}
                                        </div>
                                    ))}
                                    <div className="add-button-container">
                                        <Tooltip title={translations.addbranch} arrow>
                                            <IconButton className="branchbtn add-btn" onClick={addBranchRow}>
                                                <Add />
                                            </IconButton>
                                        </Tooltip>
                                    </div>
                                </div>
                                <div className="button-group">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>{translations.cancel}</button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>{translations.save}</button>
                                </div>
                            </form>
                        )
                    )}
                </div>
            </div>
        </div>
    </>);
}

export default EditAddon;