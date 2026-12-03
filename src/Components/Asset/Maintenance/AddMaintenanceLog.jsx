import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/Maintenance/addmaintenance.scss";

const AddMaintenanceLog = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { branches } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [assets, setAssets] = useState([]);

    const [formData, setFormData] = useState({
        branchid: branches && branches[0] ? branches[0].branchid : "",
        assetid: "",
        servicetype: "preventive",
        servicedate: new Date().toISOString().split("T")[0],
        servicecost: "",
        vendorname: "",
        technicianname: "",
        description: "",
        nextduedate: "",
        statusafterservice: "in_use"
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addmaintenance) document.title = translations.addmaintenance + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!formData.branchid && branches && branches.length > 0) {
            setFormData(prev => ({
                ...prev,
                branchid: prev.branchid || branches[0].branchid
            }));
        }
    }, [branches]);

    const branchOptions = (branches || []).map(b => ({
        label: b.businessname ? `${b.branchname} (${b.businessname})` : (b.displayLabel || b.branchname),
        value: b.branchid
    }));

    const serviceTypeOptions = [
        { value: "preventive", label: translations.preventive },
        { value: "repair", label: translations.repair },
        { value: "inspection", label: translations.inspection },
        { value: "upgrade", label: translations.upgrade }
    ];

    const statusAfterOptions = [
        { value: "in_use", label: translations.inuse },
        { value: "in_storage", label: translations.instorage },
        { value: "under_maintenance", label: translations.undermaintenance },
        { value: "in_transit", label: translations.intransit },
        { value: "damaged", label: translations.damaged },
        { value: "disposed", label: translations.disposed }
    ];

    const selectedBranchObj = (branches || []).find(b => String(b.branchid) === String(formData.branchid));
    const currencyLabel = selectedBranchObj?.currency && selectedBranchObj?.currencysymbol
        ? `(${selectedBranchObj.currency} - ${selectedBranchObj.currencysymbol})`
        : (selectedBranchObj?.currency ? `(${selectedBranchObj.currency})` : (selectedBranchObj?.currencysymbol ? `(${selectedBranchObj.currencysymbol})` : ""));

    const filteredAssets = (assets || []).filter(a => !formData.branchid || String(a.branchid) === String(formData.branchid));

    useEffect(() => {
        const loadAssets = async () => {
            if (!CheckToken(token, logoutUser, navigate) || !formData.branchid) return;
            let branchid = formData.branchid;
            try {
                const res = await fetch(`${backendUrl}/Owner/Asset/GetAssets/${ownerId}/${branchid}`, {
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (res.ok && Array.isArray(data)) {
                    setAssets(data);
                } else {
                    setAssets([]);
                }
            } catch (err) {
                console.error("Error loading assets:", err);
                setAssets([]);
            }
        };

        loadAssets();
    }, [formData.branchid, ownerId, token, backendUrl, logoutUser, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!hasAssetAccess || !canAdd('assetMaintenance')) {
            setWarningMessage(translations.permissiondenied);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.branchid) {
            setWarningMessage(translations.branchrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.assetid) {
            setWarningMessage(translations.assetrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const payload = {
                ...formData,
                currency: selectedBranchObj?.currency || "",
                currencysymbol: selectedBranchObj?.currencysymbol || "",
                currencyposition: selectedBranchObj?.currencyposition || "before",
                decimal: selectedBranchObj?.decimal !== undefined ? selectedBranchObj.decimal : 2,
                thousandseparator: selectedBranchObj?.thousandseparator || ",",
                decimalseparator: selectedBranchObj?.decimalseparator || "."
            };

            const response = await fetch(`${backendUrl}/Owner/Asset/AddMaintenanceLog/${ownerId}`, {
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
                navigate('/Asset/Maintenance', { state: { message: translations.maintenancesavedsuccessfully } });
            } else {
                setWarningMessage(resData.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/Asset/Maintenance');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddAsset-container">
                <div className="Addasset-container">
                    <h6 className="Addasset-headingname">
                        {translations.addmaintenance}
                    </h6>
                    <div className="Addasset-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={`${translations.Branches} *`}
                                            options={branchOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.branchid}
                                            onValueChange={(val) => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    branchid: val,
                                                    assetid: ""
                                                }));
                                            }}
                                            placeholder={translations.selectbranch}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={`${translations.asset} *`}
                                            options={filteredAssets}
                                            labelKey="assetname"
                                            valueKey="assetid"
                                            selectedValue={formData.assetid}
                                            onValueChange={(val) => setFormData({ ...formData, assetid: val })}
                                            placeholder={filteredAssets.length > 0 ? translations.chooseasset : translations.noassetsforbranch}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.servicetype}
                                            options={serviceTypeOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.servicetype}
                                            onValueChange={(val) => setFormData({ ...formData, servicetype: val })}
                                            placeholder={translations.selecttype}
                                            showSearch={false}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="servicedate">{translations.servicedate} *</label>
                                        <DatePicker
                                            id="servicedate"
                                            name="servicedate"
                                            selected={formData.servicedate ? new Date(formData.servicedate + "T00:00:00") : null}
                                            onChange={(date) => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    servicedate: date ? new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().split('T')[0] : ""
                                                }));
                                            }}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selectservicedate}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="servicecost">{translations.servicecost} {currencyLabel}</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            id="servicecost"
                                            className="form-control"
                                            value={formData.servicecost}
                                            onChange={(e) => setFormData({ ...formData, servicecost: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="vendorname">{translations.servicecompany}</label>
                                        <input
                                            type="text"
                                            id="vendorname"
                                            className="form-control"
                                            value={formData.vendorname}
                                            onChange={(e) => setFormData({ ...formData, vendorname: e.target.value })}
                                            placeholder={translations.serviceproviderplaceholder}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="technicianname">{translations.technician}</label>
                                        <input
                                            type="text"
                                            id="technicianname"
                                            className="form-control"
                                            value={formData.technicianname}
                                            onChange={(e) => setFormData({ ...formData, technicianname: e.target.value })}
                                            placeholder={translations.performedbyplaceholder}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.statusafterservice}
                                            options={statusAfterOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.statusafterservice}
                                            onValueChange={(val) => setFormData({ ...formData, statusafterservice: val })}
                                            placeholder={translations.selectstatus}
                                            showSearch={false}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="nextduedate">{translations.nextduedate}</label>
                                        <DatePicker
                                            id="nextduedate"
                                            name="nextduedate"
                                            selected={formData.nextduedate ? new Date(formData.nextduedate + "T00:00:00") : null}
                                            onChange={(date) => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    nextduedate: date ? new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().split('T')[0] : ""
                                                }));
                                            }}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selectnextduedate}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                        />
                                    </div>
                                </div>

                                <div className="form-group mb-4">
                                    <label htmlFor="description">{translations.description}</label>
                                    <textarea
                                        id="description"
                                        className="form-control"
                                        rows={3}
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        placeholder={translations.descriptionplaceholder}
                                    />
                                </div>

                                <div className="button-group mt-3">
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

export default AddMaintenanceLog;
