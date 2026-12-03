import { useEffect, useRef, useState } from 'react';
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { useLocation, useNavigate } from "react-router-dom";
import { Country, State, City } from 'country-state-city';
import profilePlaceholder from '../../asset/profileplaceholder.png';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import '../../Scss/Pages/General/profile.scss';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import Dropdown from '../../Components/Dropdown/Dropdown';

const Profile = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId, employeeId, isManager } = useAuth();
    const { translations, isRtl } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const token = isManager
        ? (localStorage.getItem(managerTokenName) || localStorage.getItem(adminTokenName))
        : (localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName));
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [phoneError, setPhoneError] = useState("");
    const [profileData, setProfileData] = useState({ firstname: '', lastname: '', email: '', phone: '', address: '', image: null, country: '', state: '', city: '', gender: 'Male' });
    const [imagePreview, setImagePreview] = useState(profilePlaceholder);
    const fileInputRef = useRef(null);
    const [countries, setCountries] = useState([]);
    const [states, setStates] = useState([]);
    const [cities, setCities] = useState([]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Profile) document.title = translations.Profile + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        const fetchProfileDetails = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const endpoint = isManager
                    ? `${adminPanelBackendPath}/General/manager/GetManagerDetails/${employeeId}`
                    : `${adminPanelBackendPath}/General/owner/GetownerDetails/${ownerId}`;

                const response = await fetch(endpoint, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });

                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    const profileObj = data.manager || data.owner || {};
                    let countryIsoCode = '';
                    let stateIsoCode = '';

                    if (profileObj.countryname) {
                        const allCountries = Country.getAllCountries();
                        const foundCountry = allCountries.find(c => c.name === profileObj.countryname);
                        if (foundCountry) {
                            countryIsoCode = foundCountry.isoCode;
                        }
                    }

                    if (profileObj.statename && countryIsoCode) {
                        const countryStates = State.getStatesOfCountry(countryIsoCode);
                        const foundState = countryStates.find(s => s.name === profileObj.statename);
                        if (foundState) {
                            stateIsoCode = foundState.isoCode;
                        }
                    }

                    const firstName = profileObj.firstname || profileObj.ownerfirstname || profileObj.employeefirstname || '';
                    const lastName = profileObj.lastname || profileObj.ownerlastname || profileObj.employeelastname || '';
                    const profileImg = profileObj.profileimage || profileObj.profileurl || null;

                    setProfileData({
                        firstname: firstName,
                        lastname: lastName,
                        email: profileObj.email || '',
                        phone: profileObj.phone || '',
                        address: profileObj.address || '',
                        image: profileImg,
                        country: countryIsoCode,
                        state: stateIsoCode,
                        city: profileObj.cityname || '',
                        gender: profileObj.gender || 'Male'
                    });
                    if (profileImg) setImagePreview(profileImg);
                } else {
                    setWarningMessage(translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            }
        };

        fetchProfileDetails();
    }, [token, ownerId, employeeId, isManager, adminPanelBackendPath, translations, logoutUser, navigate]);

    useEffect(() => {
        const allCountries = Country.getAllCountries().map(country => ({
            isoCode: country.isoCode,
            name: country.name
        }));
        setCountries(allCountries);
    }, []);

    useEffect(() => {
        if (profileData.country) {
            const countryStates = State.getStatesOfCountry(profileData.country).map(state => ({
                isoCode: state.isoCode,
                name: state.name
            }));
            setStates(countryStates);
        } else {
            setStates([]);
            setCities([]);
        }
    }, [profileData.country]);

    useEffect(() => {
        if (profileData.country && profileData.state) {
            const stateCities = City.getCitiesOfState(profileData.country, profileData.state).map(city => ({
                name: city.name
            }));
            setCities(stateCities);
        } else {
            setCities([]);
        }
    }, [profileData.country, profileData.state]);


    const handleChange = (e) => {
        const { name, value } = e.target;
        setProfileData((prev) => ({ ...prev, [name]: value }));
    };

    const handlePhoneChange = (value) => {
        setProfileData((prev) => ({ ...prev, phone: value || '' }));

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

    const handleCountryChange = (value) => {
        setProfileData((prev) => ({ ...prev, country: value, state: '', city: '' }));
    };

    const handleStateChange = (value) => {
        setProfileData((prev) => ({ ...prev, state: value, city: '' }));
    };

    const handleCityChange = (value) => {
        setProfileData((prev) => ({ ...prev, city: value }));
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

            setProfileData((prev) => ({ ...prev, image: file }));
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleUploadClick = () => fileInputRef.current.click();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!profileData.firstname || !profileData.lastname || !profileData.email || !profileData.phone || !profileData.address || !profileData.country || !profileData.state || !profileData.city || !profileData.gender) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            return;
        }

        let isPhoneValid = false;
        if (profileData.phone && profileData.phone.trim() !== '') {
            try {
                isPhoneValid = isValidPhoneNumber(profileData.phone);
            } catch {
                isPhoneValid = false;
            }
        }

        if (!isPhoneValid || !profileData.phone || profileData.phone.trim() === '') {
            setPhoneError(translations.invalidphonenumber);
            setWarningMessage(translations.invalidphonenumber);
            setShowWarning(true);
            return;
        }

        setPhoneError("");

        const formDataToSend = new FormData();
        formDataToSend.append("firstname", profileData.firstname);
        formDataToSend.append("lastname", profileData.lastname);
        formDataToSend.append("email", profileData.email);
        formDataToSend.append("phone", profileData.phone);
        formDataToSend.append("address", profileData.address);
        formDataToSend.append("gender", profileData.gender);
        if (profileData.country) {
            const selectedCountry = countries.find(c => c.isoCode === profileData.country);
            if (selectedCountry) {
                formDataToSend.append("countryname", selectedCountry.name);
            }
        }
        if (profileData.state) {
            const selectedState = states.find(s => s.isoCode === profileData.state);
            if (selectedState) {
                formDataToSend.append("statename", selectedState.name);
            }
        }
        if (profileData.city) {
            formDataToSend.append("cityname", profileData.city);
        }
        if (profileData.image) formDataToSend.append("image", profileData.image);

        try {
            const endpoint = isManager
                ? `${adminPanelBackendPath}/General/manager/UpdateManagerDetails/${employeeId}?ownerId=${ownerId}`
                : `${adminPanelBackendPath}/General/owner/UpdateownerDetails/${ownerId}`;

            const response = await fetch(endpoint, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin", },
                body: formDataToSend,
            });
            const data = await response.json();
            if (response.ok) {
                setAlertMessage(
                    isManager
                        ? (translations.managerdetailsupdatedsuccessfully || data.message)
                        : (translations.ownerdetailsupdatedsuccessfully || data.message)
                );
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    return (<>
        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className={`Profile-container ${isRtl ? 'rtl-profile' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
            <div className="profile-container">
                <h6 className="profile-headingname">{translations.Profile}</h6>
                <div className="profile-form-container">
                    <form onSubmit={handleSubmit}>
                        <div className='imageflex'>
                            <div className='formdiv'>
                                <div className="form-group">
                                    <label htmlFor="firstname">{translations.firstname}</label>
                                    <input
                                        type="text"
                                        name="firstname"
                                        autoComplete='off'
                                        placeholder={translations.firstnameplaceholder}
                                        value={profileData.firstname}
                                        onChange={handleChange}
                                        required
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="lastname">{translations.lastname}</label>
                                    <input
                                        type="text"
                                        name="lastname"
                                        autoComplete='off'
                                        placeholder={translations.lastnameplaceholder}
                                        value={profileData.lastname}
                                        onChange={handleChange}
                                        required
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="email">{translations.email}</label>
                                    <input
                                        type="email"
                                        name="email"
                                        autoComplete='off'
                                        placeholder={translations.emailidplaceholder}
                                        value={profileData.email}
                                        onChange={handleChange}
                                        required
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                            </div>
                            <div className='imagediv'>
                                <div className="form-group">
                                    <div className='imgpreview'>
                                        {imagePreview && (
                                            <div className="image-preview-container">
                                                <img src={imagePreview} alt="Profile Preview" className="image-preview" />
                                            </div>
                                        )}
                                        <button type="button" className="btn btn-primary upload-btn" onClick={handleUploadClick}>
                                            {translations.upload}
                                        </button>
                                        <input
                                            type="file"
                                            id="profileimage"
                                            name="image"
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
                            <div className="form-group phone-group">
                                <label>{translations.phone}</label>
                                <div className={`phone-input-wrapper ${phoneError ? 'has-phone-error' : ''}`}>
                                    <PhoneInput
                                        international
                                        defaultCountry="IN"
                                        value={profileData.phone}
                                        onChange={handlePhoneChange}
                                        placeholder={translations.phone}
                                        required
                                    />
                                    {phoneError && (
                                        <div className="phone-error-message">{phoneError}</div>
                                    )}
                                </div>
                            </div>
                            <div className="form-group">
                                <label>{translations.gender}</label>
                                <div className="radio-group">
                                    <label className="radio-label">
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="Male"
                                            checked={profileData.gender === 'Male'}
                                            onChange={(e) => setProfileData((prev) => ({ ...prev, gender: e.target.value }))}
                                            required
                                        />
                                        {translations.male}
                                    </label>
                                    <label className="radio-label">
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="Female"
                                            checked={profileData.gender === 'Female'}
                                            onChange={(e) => setProfileData((prev) => ({ ...prev, gender: e.target.value }))}
                                            required
                                        />
                                        {translations.female}
                                    </label>
                                    <label className="radio-label">
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="Intersex"
                                            checked={profileData.gender === 'Intersex'}
                                            onChange={(e) => setProfileData((prev) => ({ ...prev, gender: e.target.value }))}
                                            required
                                        />
                                        {translations.intersex}
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="address">{translations.address}</label>
                                <input
                                    type="text"
                                    name="address"
                                    autoComplete='off'
                                    placeholder={translations.addressplaceholder}
                                    value={profileData.address}
                                    onChange={handleChange}
                                    required
                                    onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                />
                            </div>
                            <div className="form-group">
                                <Dropdown
                                    label={translations.country}
                                    options={countries}
                                    labelKey="name"
                                    valueKey="isoCode"
                                    selectedValue={profileData.country}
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
                                    selectedValue={profileData.state}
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
                                    selectedValue={profileData.city}
                                    onValueChange={handleCityChange}
                                    placeholder={translations.cityselect}
                                />
                            </div>
                        </div>
                        <div className="button-group">
                            <button type="submit" className="btn btn-success submit-btn">{translations.save}</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    </>);
};

export default Profile;