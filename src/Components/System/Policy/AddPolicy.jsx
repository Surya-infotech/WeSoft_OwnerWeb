import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/System/Policy/addpolicy.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';
import PolicyEditor from './PolicyEditor';

const AddPolicy = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, isManager } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const [formData, setFormData] = useState({
        title: "",
        businessid: "",
        policyType: "order",
        content: ""
    });
    const [isLoading, setIsLoading] = useState(false);
    const [businesses, setBusinesses] = useState([]);

    const policyTypeOptions = [
        { value: 'order', label: translations.orderpolicy },
        { value: 'table_reservation', label: translations.tablereservationpolicy },
        { value: 'general', label: translations.generalpolicy }
    ];

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (isManager) {
            navigate('/Home/Dashboard', { replace: true });
        }
    }, [isManager, navigate]);

    useEffect(() => {
        if (translations.addpolicy) document.title = translations.addpolicy + " | " + softwareName;
    }, [translations, softwareName]);


    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchBusinesses = async () => {
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok && Array.isArray(data)) {
                    setBusinesses(data);
                    if (data.length > 0) {
                        setFormData(prev => ({ ...prev, businessid: data[0].businessid }));
                    }
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            }
        };

        fetchBusinesses();
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate, translations]);

    const handleBusinessChange = (val) => {
        setFormData(prev => ({ ...prev, businessid: val }));
    };

    const handlePolicyTypeChange = (val) => {
        setFormData(prev => ({ ...prev, policyType: val }));
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.businessid || !formData.title.trim() || !formData.policyType) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            return;
        }

        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/AddPolicy/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({
                    businessid: formData.businessid,
                    policyType: formData.policyType,
                    title: formData.title.trim(),
                    content: formData.content,
                    status: true
                }),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                navigate(`/System/Setting`, { state: { activeTab: 'policies', message: translations.addpolicysuccessfull } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Policy Already Exists": translations.policyalreadyexists,
                    "All fields are required": translations.allfieldrequired,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate(`/System/Setting`, { state: { activeTab: 'policies' } });
    if (isManager) return null;


    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddPolicy-container">
            <div className="addpolicy-container">
                <h6 className="addpolicy-headingname">{translations.addpolicy}</h6>
                <div className="addpolicy-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <form onSubmit={handleSubmit}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="title">{translations.policytitle} <span className="required">*</span></label>
                                    <input
                                        type="text"
                                        id="title"
                                        name="title"
                                        autoComplete="off"
                                        placeholder={translations.enterpolicytitle}
                                        autoFocus
                                        required
                                        value={formData.title}
                                        onChange={handleInputChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <Dropdown
                                        label={<>{translations.Business || translations.business} <span className="required">*</span></>}
                                        options={businesses}
                                        selectedValue={formData.businessid}
                                        onValueChange={handleBusinessChange}
                                        labelKey="businessname"
                                        valueKey="businessid"
                                        placeholder={translations.selectbusiness}
                                    />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <Dropdown
                                        label={<>{translations.policytype} <span className="required">*</span></>}
                                        options={policyTypeOptions}
                                        selectedValue={formData.policyType}
                                        onValueChange={handlePolicyTypeChange}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.selectpolicytype}
                                    />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group w-100">
                                    <label>{translations.policydetails}</label>
                                    <PolicyEditor
                                        value={formData.content}
                                        onChange={(content) => setFormData(prev => ({ ...prev, content }))}
                                        translations={translations}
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
};

export default AddPolicy;
