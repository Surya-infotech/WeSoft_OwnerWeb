import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/Transfers/addtransfer.scss";

const AddTransfer = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { branches, selectedBranch } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [assets, setAssets] = useState([]);

    const [formData, setFormData] = useState({
        frombranchid: (selectedBranch),
        assetid: "",
        tobranchid: "",
        transferdate: new Date().toISOString().split("T")[0],
        reason: ""
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addtransfer) document.title = translations.addtransfer + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!formData.frombranchid && branches && branches.length > 0) {
            const initialBranch = (selectedBranch && selectedBranch !== "all")
                ? selectedBranch
                : branches[0].branchid;
            setFormData(prev => ({
                ...prev,
                frombranchid: prev.frombranchid || initialBranch
            }));
        }
    }, [branches, selectedBranch, formData.frombranchid]);

    const filteredAssets = (assets || []).filter(a => !formData.frombranchid || String(a.branchid) === String(formData.frombranchid));

    useEffect(() => {
        const loadAssets = async () => {
            if (!CheckToken(token, logoutUser, navigate) || !formData.frombranchid) return;
            let branchid = formData.frombranchid;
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
                console.error("Error loading assets for transfer:", err);
                setAssets([]);
            }
        };

        loadAssets();
    }, [formData.frombranchid, ownerId, token, backendUrl, logoutUser, navigate]);

    const branchOptions = (branches || []).map(b => ({
        label: b.businessname ? `${b.branchname} (${b.businessname})` : (b.displayLabel || b.branchname),
        value: b.branchid,
        branchid: b.branchid,
        branchname: b.businessname ? `${b.branchname} (${b.businessname})` : (b.displayLabel || b.branchname)
    }));

    const destinationBranchOptions = branchOptions.filter(b =>
        !formData.frombranchid || String(b.value) !== String(formData.frombranchid)
    );

    const handleFromBranchChange = (val) => {
        setFormData(prev => ({
            ...prev,
            frombranchid: val,
            assetid: "",
            tobranchid: String(prev.tobranchid) === String(val) ? "" : prev.tobranchid
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!hasAssetAccess || !canAdd('assetTransfers')) {
            setWarningMessage(translations.permissiondenied);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.frombranchid) {
            setWarningMessage(translations.pleaseselectsourcebranch);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.assetid) {
            setWarningMessage(filteredAssets.length === 0 ? translations.noassetsforbranch : translations.assetrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.tobranchid) {
            setWarningMessage(translations.pleaseselectdestinationbranch);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (String(formData.frombranchid) === String(formData.tobranchid)) {
            setWarningMessage(translations.transferbranchesmustdiffer);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(`${backendUrl}/Owner/Asset/CreateTransfer/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify(formData)
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Asset/Transfers', { state: { message: translations.addtransfersuccessfull } });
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

    const handleCancel = () => navigate('/Asset/Transfers');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddAsset-container">
                <div className="Addasset-container">
                    <h6 className="Addasset-headingname">
                        {translations.addtransfer}
                    </h6>
                    <div className="Addasset-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={`${translations.frombranch} *`}
                                            options={branchOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.frombranchid}
                                            onValueChange={handleFromBranchChange}
                                            placeholder={translations.selectsourcebranch}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={`${translations.tobranch} *`}
                                            options={destinationBranchOptions}
                                            labelKey="label"
                                            valueKey="value"
                                            selectedValue={formData.tobranchid}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, tobranchid: val }))}
                                            placeholder={translations.selectdestinationbranch}
                                            disabled={!formData.frombranchid}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={`${translations.asset} *`}
                                            options={filteredAssets}
                                            labelKey="assetname"
                                            valueKey="assetid"
                                            selectedValue={formData.assetid}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, assetid: val }))}
                                            placeholder={filteredAssets.length > 0
                                                ? translations.chooseasset
                                                : translations.noassetsforbranch}
                                            disabled={!formData.frombranchid}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="transferdate">{translations.transferdate} *</label>
                                        <DatePicker
                                            id="transferdate"
                                            name="transferdate"
                                            selected={formData.transferdate ? new Date(formData.transferdate + "T00:00:00") : null}
                                            onChange={(date) => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    transferdate: date ? new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().split('T')[0] : ""
                                                }));
                                            }}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selecttransferdate}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label htmlFor="reason">{translations.reason}</label>
                                        <input
                                            type="text"
                                            id="reason"
                                            className="form-control"
                                            value={formData.reason}
                                            onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                                            placeholder={translations.transferreasonplaceholder}
                                        />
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

export default AddTransfer;