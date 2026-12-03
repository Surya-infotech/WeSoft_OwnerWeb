import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { State, City } from 'country-state-city';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { getAllowedCountries, findCountryByNameOrCode } from '../../../utils/countryUtils';
import Dropdown from '../../Dropdown/Dropdown';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import "../../../Scss/Inventory/Suppliers/addsupplier.scss";

const EditSupplier = () => {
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
    const [status, setStatus] = useState(true);
    const [phone, setPhone] = useState("");
    const [phoneError, setPhoneError] = useState("");

    const [countries, setCountries] = useState([]);
    const [states, setStates] = useState([]);
    const [cities, setCities] = useState([]);
    const [selectedCountry, setSelectedCountry] = useState('');
    const [selectedState, setSelectedState] = useState('');
    const [selectedCity, setSelectedCity] = useState('');

    const [formData, setFormData] = useState({
        suppliername: "",
        contactperson: "",
        email: "",
        taxnumber: "",
        address: ""
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editsupplier) document.title = translations.editsupplier + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        setCountries(getAllowedCountries());
    }, []);

    useEffect(() => {
        if (selectedCountry) {
            const countryStates = State.getStatesOfCountry(selectedCountry).map(state => ({
                isoCode: state.isoCode,
                name: state.name
            }));
            setStates(countryStates);
        } else {
            setStates([]);
            setCities([]);
        }
    }, [selectedCountry]);

    useEffect(() => {
        if (selectedCountry && selectedState) {
            const stateCities = City.getCitiesOfState(selectedCountry, selectedState).map(city => ({
                name: city.name
            }));
            setCities(stateCities);
        } else {
            setCities([]);
        }
    }, [selectedCountry, selectedState]);

    useEffect(() => {
        const fetchSupplier = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setIsLoading(true);
                const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetSupplier/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok && data) {
                    setFormData({
                        suppliername: data.suppliername || "",
                        contactperson: data.contactperson || "",
                        email: data.email || "",
                        taxnumber: data.taxnumber || "",
                        address: data.address || ""
                    });
                    setPhone(data.phone || "");

                    let countryIso = data.countrycode || "";
                    if (!countryIso && (data.country || data.countryname)) {
                        const c = findCountryByNameOrCode(data.country || data.countryname);
                        if (c) countryIso = c.isoCode;
                    }
                    setSelectedCountry(countryIso);

                    if (countryIso && (data.state || data.statename)) {
                        const countryStates = State.getStatesOfCountry(countryIso);
                        const s = countryStates.find(st =>
                            st.name.toLowerCase() === (data.state || data.statename).toLowerCase() ||
                            st.isoCode === data.state
                        );
                        if (s) setSelectedState(s.isoCode);
                    }

                    if (data.city || data.cityname) {
                        setSelectedCity(data.city || data.cityname);
                    }
                    setStatus(data.status !== undefined ? Boolean(data.status) : true);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Supplier not found": translations.suppliernotfound,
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
        fetchSupplier();
    }, [id, ownerId, token, navigate, logoutUser, adminPanelBackendPath, translations]);

    const handleCountryChange = (value) => {
        setSelectedCountry(value);
        setSelectedState('');
        setSelectedCity('');
    };

    const handleStateChange = (value) => {
        setSelectedState(value);
        setSelectedCity('');
    };

    const handleCityChange = (value) => {
        setSelectedCity(value);
    };

    const handlePhoneChange = (value) => {
        setPhone(value || '');

        if (!value || value.trim() === '') {
            setPhoneError("");
            return;
        }

        try {
            const isValid = isValidPhoneNumber(value);
            if (isValid) {
                setPhoneError("");
            } else {
                if (value.length >= 10) {
                    setPhoneError(translations.invalidphonenumber);
                } else {
                    setPhoneError("");
                }
            }
        } catch {
            if (value.length >= 10) {
                setPhoneError(translations.invalidphonenumber);
            } else {
                setPhoneError("");
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.suppliername || !formData.suppliername.trim() || !phone || !phone.trim()) {
            setWarningMessage(translations.allfieldsarerequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (phone && phone.trim() !== '') {
            try {
                if (!isValidPhoneNumber(phone)) {
                    setWarningMessage(translations.invalidphonenumber);
                    setShowWarning(true);
                    setIsLoading(false);
                    return;
                }
            } catch {
                setWarningMessage(translations.invalidphonenumber);
                setShowWarning(true);
                setIsLoading(false);
                return;
            }
        }

        const selectedCountryObj = countries.find(c => c.isoCode === selectedCountry);
        const selectedCountryName = selectedCountryObj ? selectedCountryObj.name : "";
        const selectedStateObj = states.find(s => s.isoCode === selectedState);
        const selectedStateName = selectedStateObj ? selectedStateObj.name : "";

        const payload = {
            suppliername: formData.suppliername.trim(),
            contactperson: formData.contactperson ? formData.contactperson.trim() : "",
            phone: phone.trim(),
            email: formData.email ? formData.email.trim() : "",
            taxnumber: formData.taxnumber ? formData.taxnumber.trim() : "",
            address: formData.address ? formData.address.trim() : "",
            country: selectedCountryName,
            countryname: selectedCountryName,
            countrycode: selectedCountry,
            state: selectedStateName,
            statename: selectedStateName,
            city: selectedCity,
            cityname: selectedCity,
            status: status
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateSupplier/${ownerId}/${id}`, {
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
                navigate('/Inventory/Suppliers', { state: { message: translations.supplierupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Supplier not found": translations.suppliernotfound,
                    "Supplier name and phone are required": translations.allfieldsarerequired,
                    "Supplier name already exists": translations.suppliernamealreadyexists || resData.message,
                    "Phone number already exists": translations.phonenumberalreadyexists || translations.phonealreadyexists || resData.message,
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

    const handleCancel = () => navigate('/Inventory/Suppliers');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddSupplier-container">
                <div className="Addsupplier-container">
                    <h6 className="Addsupplier-headingname">{translations.editsupplier}</h6>
                    <div className="Addsupplier-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="suppliername">{translations.suppliername} *</label>
                                        <input
                                            type="text"
                                            id="suppliername"
                                            className="form-control"
                                            value={formData.suppliername}
                                            onChange={(e) => setFormData({ ...formData, suppliername: e.target.value })}
                                            placeholder={translations.suppliernameplaceholder}
                                            required
                                            autoComplete="off"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="contactperson">{translations.contactperson}</label>
                                        <input
                                            type="text"
                                            id="contactperson"
                                            className="form-control"
                                            value={formData.contactperson}
                                            onChange={(e) => setFormData({ ...formData, contactperson: e.target.value })}
                                            placeholder={translations.contactpersonplaceholder}
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group phone-group">
                                        <label>{translations.phone} *</label>
                                        <div className={`phone-input-wrapper ${phoneError ? 'has-phone-error' : ''}`}>
                                            <PhoneInput
                                                international
                                                placeholder={translations.phonenumberplaceholder}
                                                value={phone}
                                                onChange={handlePhoneChange}
                                                defaultCountry="IN"
                                                required
                                                autoComplete="off"
                                            />
                                            {phoneError && (
                                                <div className="phone-error-message">{phoneError}</div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="email">{translations.email}</label>
                                        <input
                                            type="email"
                                            id="email"
                                            className="form-control"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            placeholder={translations.supplieremailplaceholder}
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="taxnumber">{translations.taxnumber}</label>
                                        <input
                                            type="text"
                                            id="taxnumber"
                                            className="form-control"
                                            value={formData.taxnumber}
                                            onChange={(e) => setFormData({ ...formData, taxnumber: e.target.value })}
                                            placeholder={translations.taxnumbervalueplaceholder}
                                            autoComplete="off"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.country}
                                            options={countries}
                                            labelKey="name"
                                            valueKey="isoCode"
                                            selectedValue={selectedCountry}
                                            onValueChange={handleCountryChange}
                                            placeholder={translations.countryselect}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.state}
                                            options={states}
                                            labelKey="name"
                                            valueKey="isoCode"
                                            selectedValue={selectedState}
                                            onValueChange={handleStateChange}
                                            placeholder={translations.stateselect}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.city}
                                            options={cities}
                                            labelKey="name"
                                            valueKey="name"
                                            selectedValue={selectedCity}
                                            onValueChange={handleCityChange}
                                            placeholder={translations.cityselect}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="address">{translations.address}</label>
                                        <textarea
                                            id="address"
                                            className="form-control"
                                            rows="2"
                                            value={formData.address}
                                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                            placeholder={translations.addressplaceholder}
                                            autoComplete="off"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <CustomSwitch checked={status} onChange={(e) => setStatus(e.target.checked)} />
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

export default EditSupplier;
