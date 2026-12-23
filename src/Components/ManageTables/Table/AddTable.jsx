import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/ManageTables/Table/addtable.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';

const AddTable = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [formData, setFormData] = useState({ tableno: "", capacity: "", shape: "rect" });
    const [locations, setLocations] = useState({ businesses: [], areas: [], branches: [], selectedBusiness: null, selectedArea: null, selectedBranch: null });
    const { businesses, areas, branches, selectedBusiness, selectedArea, selectedBranch } = locations;
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addtable) document.title = translations.addtable + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        fetchData(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, "businesses");
    }, [token, logoutUser, navigate, adminPanelBackendPath, ownerId]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        let businessid = selectedBusiness;
        if (selectedBusiness) {
            fetchData(`${adminPanelBackendPath}/Owner/Main/GetBranches_business/${ownerId}/${businessid}`, "branches");
        } else {
            setLocations(prev => ({ ...prev, branches: [] }));
        }
    }, [token, logoutUser, navigate, adminPanelBackendPath, selectedBusiness, ownerId]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        fetchData(`${adminPanelBackendPath}/Owner/ManageTable/GetArea/${ownerId}`, "areas");
    }, [token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations]);

    const fetchData = async (url, type) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setLocations(prev => ({ ...prev, [type]: data }));
            } else {
                const errorMessages = {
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

    const handleSelectionChange = (key, value) => {
        setLocations(prev => ({
            ...prev,
            [key]: value,
            ...(key === "selectedBusiness" && { selectedBranch: null }),
        }));
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!selectedBusiness || !selectedArea || !selectedBranch || !formData.tableno || !formData.capacity) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const tableData = {
            businessid: selectedBusiness,
            areaid: selectedArea,
            branchid: selectedBranch,
            tableno: formData.tableno,
            capacity: parseInt(formData.capacity, 10),
            layout: { shape: formData.shape || "rect" },
        };

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/AddTable/${ownerId}`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify(tableData),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(`/ManageTables/Tables`, { state: { message: translations.addtablesuccessfull } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
                    "Area not found": translations.areanotfound,
                    "Table number already exists in this area and branch": translations.tablenoalreadyexists,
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

    const handleCancel = () => navigate(`/ManageTables/Tables`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddTable-container">
            <div className="addtable-container">
                <h6 className="addtable-headingname">{translations.addtable}</h6>
                <div className="addtable-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <form onSubmit={handleSubmit}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="tableno">{translations.tableno}</label>
                                    <input
                                        type="text"
                                        id="tableno"
                                        name="tableno"
                                        autoComplete="off"
                                        placeholder={translations.tablenoplaceholder}
                                        value={formData.tableno}
                                        onChange={handleChange}
                                        required
                                        autoFocus
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="business">{translations.businessname}</label>
                                    <Dropdown
                                        options={businesses}
                                        selectedValue={selectedBusiness}
                                        onValueChange={(value) => handleSelectionChange("selectedBusiness", value)}
                                        labelKey="businessname"
                                        valueKey="businessid"
                                        placeholder={translations.businessselect}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="branch">{translations.branch}</label>
                                    <Dropdown
                                        options={branches}
                                        selectedValue={selectedBranch}
                                        onValueChange={(value) => handleSelectionChange("selectedBranch", value)}
                                        labelKey="branchname"
                                        valueKey="branchid"
                                        placeholder={translations.branchselect}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="area">{translations.area}</label>
                                    <Dropdown
                                        options={areas}
                                        selectedValue={selectedArea}
                                        onValueChange={(value) => handleSelectionChange("selectedArea", value)}
                                        labelKey="areaname"
                                        valueKey="areaid"
                                        placeholder={translations.selectarea}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="capacity">{translations.capacity}</label>
                                    <input
                                        type="number"
                                        id="capacity"
                                        name="capacity"
                                        placeholder={translations.capacityplaceholder}
                                        value={formData.capacity}
                                        onChange={handleChange}
                                        required
                                        min="1"
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="shape">{translations.shape }</label>
                                    <Dropdown
                                        options={[
                                            { label: translations.rectangle , value: "rect" },
                                            { label: translations.square , value: "square" },
                                            { label: translations.round , value: "round" },
                                        ]}
                                        selectedValue={formData.shape}
                                        onValueChange={(value) => setFormData(prev => ({ ...prev, shape: value || "rect" }))}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.shape }
                                    />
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
};

export default AddTable;