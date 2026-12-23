import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/System/Tax/addtax.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { getAllowedCountries } from '../../../utils/countryUtils';
import Dropdown from '../../Dropdown/Dropdown';

const AddTax = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const [formData, setFormData] = useState({ taxname: "", taxtype: "fixed", price: "", taxcomputation: "exclusive", country: "" });
    const [isLoading, setIsLoading] = useState(false);
    const [countries, setCountries] = useState([]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addtax) document.title = translations.addtax + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        setCountries(getAllowedCountries());
    }, []);

    const handleCountryChange = (val) => {
        setFormData(prev => ({ ...prev, country: val }));
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;

        if (name === "price") {
            let newValue = value.replace(/^\s+/, "");
            if (formData.taxtype === "percentage" && Number(newValue) > 99) newValue = "";
            setFormData({ ...formData, [name]: newValue });
        } else setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.country) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            return;
        }
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const taxData = {
                ...formData,
                price: Number(formData.price) || 0,
            };
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/AddTax/${ownerId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify(taxData),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) navigate(`/System/Setting`, { state: { activeTab: 'tax', message: translations.addtaxsuccessfull } });
            else {
                const errorMessages = {
                    "All fields are required": translations.allfieldrequired,
                    "Owner not found": translations.ownernotfound,
                    "Tax Name Already Exists": translations.taxnamealreadyexists,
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

    const handleCancel = () => navigate(`/System/Setting`, { state: { activeTab: 'tax' } });

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddTax-container">
            <div className="Addtax-container">
                <h6 className="Addtax-headingname">{translations.addtax}</h6>
                <div className="Addtax-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <form onSubmit={handleSubmit}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="taxname">{translations.taxname} <span className="required">*</span></label>
                                    <input
                                        type="text"
                                        id="taxname"
                                        name="taxname"
                                        autoComplete="off"
                                        placeholder={translations.taxnameplaceholder}
                                        autoFocus
                                        required
                                        value={formData.taxname}
                                        onChange={handleInputChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <Dropdown
                                        label={<>{translations.country} <span className="required">*</span></>}
                                        options={countries}
                                        selectedValue={formData.country}
                                        onValueChange={handleCountryChange}
                                        labelKey="name"
                                        valueKey="name"
                                        placeholder={translations.countryselect}
                                    />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>{translations.taxtype}</label>
                                    <div className="radio-group">
                                        <label className="radio-label">
                                            <input
                                                type="radio"
                                                name="taxtype"
                                                value="fixed"
                                                checked={formData.taxtype === "fixed"}
                                                onChange={handleInputChange}
                                            />
                                            {translations.fixed}
                                        </label>
                                        <label className="radio-label">
                                            <input
                                                type="radio"
                                                name="taxtype"
                                                value="percentage"
                                                checked={formData.taxtype === "percentage"}
                                                onChange={handleInputChange}
                                            />
                                            {translations.percentage}
                                        </label>
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label>{translations.taxcomputation}</label>
                                    <div className="radio-group">
                                        <label className="radio-label">
                                            <input
                                                type="radio"
                                                name="taxcomputation"
                                                value="exclusive"
                                                checked={formData.taxcomputation === "exclusive"}
                                                onChange={handleInputChange}
                                            />
                                            {translations.exclusive}
                                        </label>
                                        <label className="radio-label">
                                            <input
                                                type="radio"
                                                name="taxcomputation"
                                                value="inclusive"
                                                checked={formData.taxcomputation === "inclusive"}
                                                onChange={handleInputChange}
                                            />
                                            {translations.inclusive}
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="price">
                                        {translations.taxprice} {formData.taxtype === "percentage" && <span className="percentage-sign"> (%)</span>}
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        id="price"
                                        name="price"
                                        autoComplete="off"
                                        placeholder={translations.priceplaceholder}
                                        required
                                        value={formData.price}
                                        onChange={handleInputChange}
                                    />
                                </div>
                            </div>
                            <div className="button-group">
                                <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel} disabled={isLoading}>{translations.cancel}</button>
                                <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>{translations.save}</button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    </>);
}

export default AddTax;