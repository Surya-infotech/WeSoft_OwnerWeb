import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import HrmsLockedCard from '../HrmsLockedCard';
import Dropdown from '../../Dropdown/Dropdown';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/HRMS/ShiftTemplates/addshifttemplate.scss';

const SHIFT_COLORS = ['#0284c7', '#16a34a', '#9333ea', '#d97706', '#dc2626', '#0f766e'];

const AddShiftTemplate = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { selectedBranch, branches: contextBranches } = useBranchFiscal();
    const { hasHrmsAccess, loading: subLoading } = useSubscriptionModules();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [branches, setBranches] = useState(contextBranches || []);
    const [formData, setFormData] = useState({
        branchid: selectedBranch || '',
        name: '',
        startTimeLocal: '08:00',
        endTimeLocal: '16:00',
        breakMinutes: '30',
        color: SHIFT_COLORS[0],
    });
    const [isLoading, setIsLoading] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    useEffect(() => {
        if (translations.addtemplate) {
            document.title = `${translations.addtemplate} | ${softwareName}`;
        }
    }, [translations.addtemplate, softwareName]);

    useEffect(() => {
        if (subLoading || !hasHrmsAccess) return;
        const fetchBranches = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(
                    `${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`,
                    {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                    }
                );
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok && Array.isArray(data)) {
                    setBranches(data);
                    setFormData((prev) => ({
                        ...prev,
                        branchid: prev.branchid || selectedBranch || (data[0]?.branchid ?? ''),
                    }));
                }
            } catch {
                // Keep context branches fallback
            }
        };
        fetchBranches();
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate, selectedBranch, subLoading, hasHrmsAccess]);

    const branchOptions = (branches || []).map((b) => ({
        label: b.businessname ? `${b.branchname} (${b.businessname})` : (b.displayLabel || b.branchname),
        value: b.branchid,
    }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.branchid) {
            setWarningMessage(translations.branchselect);
            setShowWarning(true);
            return;
        }
        if (!formData.name || !formData.name.trim()) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            return;
        }

        setIsLoading(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/AddShiftTemplate/${ownerId}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                        'x-user': 'admin',
                    },
                    body: JSON.stringify({
                        branchid: formData.branchid,
                        name: formData.name.trim(),
                        startTimeLocal: formData.startTimeLocal,
                        endTimeLocal: formData.endTimeLocal,
                        breakMinutes: Number(formData.breakMinutes || 0),
                        color: formData.color,
                    }),
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/HRMS/ShiftTemplates', {
                    state: {
                        message:
                            translations.shifttemplatecreatedsuccessfully,
                    },
                });
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Branch not found': translations.invalidBranchSelected,
                    'Shift template name already exists':
                        translations.shifttemplatenamealreadyexists,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/HRMS/ShiftTemplates');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddShiftTemplate-container">
                <div className="Addshifttemplate-container">
                    <h6 className="Addshifttemplate-headingname">{translations.addtemplate}</h6>
                    <div className="Addshifttemplate-form-container">
                        {!subLoading && !hasHrmsAccess ? (
                            <HrmsLockedCard />
                        ) : isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="name">{translations.templatename}</label>
                                        <input
                                            type="text"
                                            id="name"
                                            name="name"
                                            placeholder={translations.shifttemplatenameplaceholder}
                                            autoFocus
                                            required
                                            value={formData.name}
                                            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ''))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <Dropdown
                                            label={translations.branch}
                                            options={branchOptions}
                                            selectedValue={formData.branchid}
                                            onValueChange={(val) => setFormData((prev) => ({ ...prev, branchid: val }))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.branchselect}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="startTimeLocal">{translations.starttime}</label>
                                        <input
                                            type="time"
                                            id="startTimeLocal"
                                            name="startTimeLocal"
                                            required
                                            value={formData.startTimeLocal}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, startTimeLocal: e.target.value }))
                                            }
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="endTimeLocal">{translations.endtime}</label>
                                        <input
                                            type="time"
                                            id="endTimeLocal"
                                            name="endTimeLocal"
                                            required
                                            value={formData.endTimeLocal}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, endTimeLocal: e.target.value }))
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="breakMinutes">{translations.breakminutes}</label>
                                        <input
                                            type="number"
                                            id="breakMinutes"
                                            name="breakMinutes"
                                            min="0"
                                            max="240"
                                            value={formData.breakMinutes}
                                            onChange={(e) =>
                                                setFormData((prev) => ({ ...prev, breakMinutes: e.target.value }))
                                            }
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.shiftcolor}</label>
                                        <div className="color-swatches">
                                            {SHIFT_COLORS.map((hex) => (
                                                <button
                                                    key={hex}
                                                    type="button"
                                                    className={`color-swatch ${formData.color === hex ? 'active' : ''}`}
                                                    style={{ backgroundColor: hex }}
                                                    onClick={() => setFormData((prev) => ({ ...prev, color: hex }))}
                                                    aria-label={hex}
                                                />
                                            ))}
                                        </div>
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

export default AddShiftTemplate;
