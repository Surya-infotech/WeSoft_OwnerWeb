import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useRef, useState } from 'react';
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import { useNavigate, useParams } from "react-router-dom";
import { State, City } from 'country-state-city';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Main/Branch/addbranch.scss";
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { getAllowedCountries, findCountryByNameOrCode } from '../../../utils/countryUtils';
import "react-phone-number-input/style.css";
import Dropdown from '../../Dropdown/Dropdown';

const EditBranch = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [phoneError, setPhoneError] = useState("");
    const [locations, setLocations] = useState({ businesses: [], selectedBusiness: null });
    const { businesses, selectedBusiness } = locations;
    const [countries, setCountries] = useState([]);
    const [states, setStates] = useState([]);
    const [cities, setCities] = useState([]);
    const [selectedCountry, setSelectedCountry] = useState('');
    const [selectedState, setSelectedState] = useState('');
    const [selectedCity, setSelectedCity] = useState('');
    const [branchDetails, setBranchDetails] = useState({ branchname: "", phone: "", address: "", postalcode: "", image: null });
    const [status, setStatus] = useState(false);
    const [imagePreview, setImagePreview] = useState('/placeholder.png');
    const fileInputRef = useRef(null);
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editbranch) document.title = translations.editbranch + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        fetchBranchDetails();
        fetchData(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, "businesses");
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate]);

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

    const fetchBranchDetails = async () => {
        setIsLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranch/${ownerId}/${id}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setBranchDetails({ branchname: data.branchname, phone: data.phone, address: data.address, postalcode: data.postalcode || "" });
                setLocations((prev) => ({
                    ...prev,
                    selectedBusiness: data.businessid,
                }));

                let countryIsoCode = '';
                if (data.countryname) {
                    const foundCountry = findCountryByNameOrCode(data.countryname);
                    if (foundCountry) {
                        countryIsoCode = foundCountry.isoCode;
                    }
                }
                setSelectedCountry(countryIsoCode);

                if (data.statename && countryIsoCode) {
                    const countryStates = State.getStatesOfCountry(countryIsoCode);
                    const foundState = countryStates.find(s => s.name === data.statename);
                    if (foundState) {
                        setSelectedState(foundState.isoCode);
                    }
                }

                if (data.cityname) {
                    setSelectedCity(data.cityname);
                }
                setStatus(data.status || false);
                setImagePreview(data.imageUrl);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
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

    const fetchData = async (url, type) => {
        try {
            const response = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) setLocations((prev) => ({ ...prev, [type]: data }));
            else {
                const errorMessages = {
                    "Failed to fetch City": translations.citynotfetch,
                    "Failed to fetch states": translations.statenotfetch,
                    "Error fetching countries": translations.countrynotfetch,
                    "Failed to fetch currency": translations.currencynotfetch,
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleSwitchChange = (event) => setStatus(event.target.checked);


    const handleSelectionChange = (key, value) => {
        setLocations((prev) => ({
            ...prev,
            [key]: value
        }));
    };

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

    const handleChange = (e) => {
        const { name, value } = e.target;
        setBranchDetails((prev) => ({ ...prev, [name]: value }));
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

            setBranchDetails({ ...branchDetails, image: file });
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleUploadClick = () => fileInputRef.current.click();

    const handlePhoneChange = (value) => {
        setBranchDetails((prev) => ({ ...prev, phone: value || '' }));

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

        if (!selectedCountry || !selectedState || !selectedCity) {
            setWarningMessage(translations.pleaseselectalllocationdetails);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        let isPhoneValid = false;
        if (branchDetails.phone && branchDetails.phone.trim() !== '') {
            try {
                isPhoneValid = isValidPhoneNumber(branchDetails.phone);
            } catch {
                isPhoneValid = false;
            }
        }

        if (!isPhoneValid || !branchDetails.phone || branchDetails.phone.trim() === '') {
            setPhoneError(translations.invalidphonenumber);
            setWarningMessage(translations.invalidphonenumber);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        setPhoneError("");

        const selectedCountryData = countries.find(c => c.isoCode === selectedCountry);
        const selectedStateData = states.find(s => s.isoCode === selectedState);
        const selectedCityName = selectedCity;

        const formData = new FormData();
        formData.append("branchname", branchDetails.branchname);
        formData.append("phone", branchDetails.phone);
        formData.append("address", branchDetails.address);
        formData.append("postalcode", branchDetails.postalcode);
        formData.append("businessid", selectedBusiness);
        if (selectedCountryData) {
            formData.append("countryname", selectedCountryData.name);
        }
        if (selectedStateData) {
            formData.append("statename", selectedStateData.name);
        }
        if (selectedCityName) {
            formData.append("cityname", selectedCityName);
        }
        formData.append("status", status);
        if (branchDetails.image) {
            formData.append("image", branchDetails.image);
        }

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/EditBranch/${ownerId}/${id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: formData,
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) navigate(`/Management/Branches`, { state: { message: translations.updatebranchsuccessfull } });
            else {
                const errorMessages = {
                    "Branch limit exceeded. You have reached the maximum limit of branches for your current plan.": translations.branchlimitexceeded,
                    "Error updating usage limits. Branch was updated but usage limits could not be updated.": translations.errorupdatingbranchupdatesusagelimits,
                    "You do not have an active subscription. Please subscribe to a plan first.": translations.noactivesubscription,
                    "Owner not found": translations.ownernotfound,
                    "Please Select Business Details": translations.selectbusinessdetails,
                    "Please Select Currency": translations.pleaseselectcurrency,
                    "Branch name already exists for this Business": translations.branchnamealreadyexists,
                    "Phone No. Already Exists": translations.phonealreadyexists,
                    "Branch not found": translations.branchnotfound,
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

    const handleCancel = () => navigate(`/Management/Branches`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddBranch-container">
            <div className="Addbranch-container">
                <h6 className="Addbranch-headingname">{translations.editbranch}</h6>
                <div className="Addbranch-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <form onSubmit={handleSubmit}>
                            <div className='imageflex'>
                                <div className='formdiv'>
                                    <div className="form-group">
                                        <label htmlFor="branchname">{translations.branchname}</label>
                                        <input
                                            type="text"
                                            name="branchname"
                                            autoComplete='off'
                                            placeholder={translations.branchnameplaceholder}
                                            value={branchDetails.branchname}
                                            onChange={handleChange}
                                            required
                                            className="form-control"
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.businessname}
                                            options={businesses}
                                            selectedValue={selectedBusiness}
                                            onValueChange={(value) => handleSelectionChange("selectedBusiness", value)}
                                            labelKey="businessname"
                                            valueKey="businessid"
                                            placeholder={translations.businessselect}
                                        />
                                    </div>
                                    <div className="form-group phone-group">
                                        <label>{translations.phone}</label>
                                        <div className={`phone-input-wrapper ${phoneError ? 'has-phone-error' : ''}`}>
                                            <PhoneInput
                                                international
                                                placeholder={translations.phonenumberplaceholder}
                                                value={branchDetails.phone}
                                                onChange={handlePhoneChange}
                                                defaultCountry="IN"
                                                required
                                            />
                                            {phoneError && (
                                                <div className="phone-error-message">{phoneError}</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className='imagediv'>
                                    <div className="form-group">
                                        <div className='imgpreview'>
                                            {imagePreview && (
                                                <div className="image-preview-container">
                                                    <img src={imagePreview} alt="Branch Preview" className="image-preview" />
                                                </div>
                                            )}
                                            <button type="button" className="btn btn-primary upload-btn" onClick={handleUploadClick}>
                                                {translations.upload}
                                            </button>
                                            <input
                                                type="file"
                                                id="branchImage"
                                                name="branchImage"
                                                accept="image/*"
                                                ref={fileInputRef}
                                                onChange={handleImageChange}
                                                className="file-input-hidden"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className='form-row'>
                                <div className="form-group">
                                    <label htmlFor="address">{translations.address}</label>
                                    <input
                                        type="text"
                                        id="address"
                                        name="address"
                                        autoComplete='off'
                                        placeholder={translations.addressplaceholder}
                                        required
                                        value={branchDetails.address}
                                        onChange={handleChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="postalcode">{translations.postalcode}</label>
                                    <input
                                        type="text"
                                        id="postalcode"
                                        name="postalcode"
                                        autoComplete='off'
                                        placeholder={translations.postalcodeplaceholder}
                                        required
                                        value={branchDetails.postalcode}
                                        onChange={handleChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                            </div>
                            <div className="form-row">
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
                            </div>
                            <div className="form-row">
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
                                <div className="form-group">
                                    <label htmlFor="status">{translations.status}</label>
                                    <CustomSwitch checked={status} onChange={handleSwitchChange} />
                                </div>
                            </div>
                            <div className="button-group">
                                <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>{translations.cancel}</button>
                                <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>{translations.save}</button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    </>);
}

export default EditBranch;