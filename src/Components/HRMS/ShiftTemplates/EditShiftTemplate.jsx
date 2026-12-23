import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import HrmsLockedCard from '../HrmsLockedCard';
import Dropdown from '../../Dropdown/Dropdown';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/HRMS/ShiftTemplates/addshifttemplate.scss';

const SHIFT_COLORS = ['#0284c7', '#16a34a', '#9333ea', '#d97706', '#dc2626', '#0f766e'];

const EditShiftTemplate = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { branches: contextBranches } = useBranchFiscal();
    const { hasHrmsAccess, loading: subLoading } = useSubscriptionModules();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [branches, setBranches] = useState(contextBranches || []);
    const [formData, setFormData] = useState({
        branchid: '',
        name: '',
        startTimeLocal: '08:00',
        endTimeLocal: '16:00',
        breakMinutes: '30',
        color: SHIFT_COLORS[0],
    });
    const [isActive, setIsActive] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    useEffect(() => {
        if (translations.edittemplate) {
            document.title = `${translations.edittemplate} | ${softwareName}`;
        }
    }, [translations.edittemplate, softwareName]);

    useEffect(() => {
        if (subLoading || !hasHrmsAccess) {
            setIsLoading(false);
            return;
        }
        const fetchTemplateAndBranches = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            setIsLoading(true);
            try {
                const headers = {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    'x-user': 'admin',
                };
                const [tplRes, branchRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/HRMS/GetShiftTemplate/${ownerId}/${id}`, { method: 'GET', headers }),
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, { method: 'GET', headers }),
                ]);
                const [tplResult, branchResult] = await Promise.all([tplRes.json(), branchRes.json()]);
                if (HandleUnauthorized(tplResult, logoutUser, navigate) || HandleUnauthorized(branchResult, logoutUser, navigate)) {
                    return;
                }
                if (branchRes.ok && Array.isArray(branchResult)) {
                    setBranches(branchResult);
                }
                if (tplRes.ok) {
                    setFormData({
                        branchid: tplResult.branchid || '',
                        name: tplResult.name || '',
                        startTimeLocal: tplResult.startTimeLocal || '08:00',
                        endTimeLocal: tplResult.endTimeLocal || '16:00',
                        breakMinutes: String(tplResult.breakMinutes ?? 0),
                        color: tplResult.color || SHIFT_COLORS[0],
                    });
                    setIsActive(tplResult.isActive !== undefined ? Boolean(tplResult.isActive) : true);
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Shift template not found': translations.shifttemplatenotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[tplResult.message] || tplResult.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTemplateAndBranches();
    }, [id, ownerId, token, adminPanelBackendPath, logoutUser, navigate, translations, subLoading, hasHrmsAccess]);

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
                `${adminPanelBackendPath}/Owner/HRMS/UpdateShiftTemplate/${ownerId}/${id}`,
                {
                    method: 'PUT',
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
                        isActive,
                    }),
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/HRMS/ShiftTemplates', {
                    state: {
                        message:
                            translations.shifttemplateupdatedsuccessfully,
                    },
                });
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Shift template not found': translations.shifttemplatenotfound,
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
                    <h6 className="Addshifttemplate-headingname">
                        {translations.edittemplate}
                    </h6>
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

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={isActive}
                                                onChange={(e) => setIsActive(e.target.checked)}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group" />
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

export default EditShiftTemplate;