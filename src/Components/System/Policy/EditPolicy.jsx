import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/System/Policy/addpolicy.scss";
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';
import PolicyEditor from './PolicyEditor';

const EditPolicy = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { logoutUser, ownerId, isManager } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [formData, setFormData] = useState({
        title: "",
        businessid: "",
        policyType: "order",
        content: ""
    });
    const [status, setStatus] = useState(true);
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
        if (translations.editpolicy) document.title = translations.editpolicy + " | " + softwareName;
    }, [translations, softwareName]);


    useEffect(() => {
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            try {
                // Fetch businesses
                const bizRes = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    },
                });
                const bizData = await bizRes.json();
                if (HandleUnauthorized(bizData, logoutUser, navigate)) return;

                if (bizRes.ok && Array.isArray(bizData)) {
                    setBusinesses(bizData);
                }

                // Fetch policy details
                const policyRes = await fetch(`${adminPanelBackendPath}/Owner/System/GetPolicy/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });

                const result = await policyRes.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (policyRes.ok && result) {
                    setFormData({
                        title: result.title || "",
                        businessid: result.businessid,
                        policyType: result.policyType || "order",
                        content: result.content || ""
                    });
                    setStatus(result.status !== undefined ? Boolean(result.status) : true);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Policy not found": translations.nopolicyfound,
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

        fetchData();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations]);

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

    const handleSwitchChange = () => {
        setStatus(prev => !prev);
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
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/EditPolicy/${ownerId}/${id}`, {
                method: "PUT",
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
                    status
                }),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                navigate(`/System/Setting`, { state: { activeTab: 'policies', message: translations.updatepolicysuccessfull } });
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
                <h6 className="addpolicy-headingname">{translations.editpolicy}</h6>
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
                                        required
                                        autoFocus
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
                                <div className="form-group">
                                    <label htmlFor="status">{translations.status}</label>
                                    <CustomSwitch checked={status} onChange={handleSwitchChange} />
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

export default EditPolicy;
