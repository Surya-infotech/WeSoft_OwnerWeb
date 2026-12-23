import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Checkbox, CircularProgress } from '@mui/material';
import Dropdown from '../../Dropdown/Dropdown';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import SearchInput from '../../../Pages/Custom/SearchInput';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Pages/Custom/deletemodal.scss';

const CreateStockCountModal = ({ open, onClose, onCreated }) => {
    const { ownerId, logoutUser } = useAuth();
    const { branches, selectedBranch, selectedBranchData } = useBranchFiscal();
    const { translations } = useLanguage();
    const navigate = useNavigate();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const activeBranchId = useMemo(() => {
        if (selectedBranchData?.branchid) return String(selectedBranchData.branchid);
        if (selectedBranch && selectedBranch !== 'all') return String(selectedBranch);
        return branches[0]?.branchid ? String(branches[0].branchid) : '';
    }, [selectedBranchData, selectedBranch, branches]);

    const [scopeType, setScopeType] = useState('FULL_BRANCH');
    const [categoryId, setCategoryId] = useState('');
    const [freezeMode, setFreezeMode] = useState('LIVE_DELTA');
    const [blindCount, setBlindCount] = useState(false);
    const [notes, setNotes] = useState('');
    const [categories, setCategories] = useState([]);
    const [branchIngredients, setBranchIngredients] = useState([]);
    const [selectedIngredientIds, setSelectedIngredientIds] = useState([]);
    const [ingSearch, setIngSearch] = useState('');
    const [loadingMeta, setLoadingMeta] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!open) return;
        setScopeType('FULL_BRANCH');
        setCategoryId('');
        setFreezeMode('LIVE_DELTA');
        setBlindCount(false);
        setNotes('');
        setBranchIngredients([]);
        setSelectedIngredientIds([]);
        setIngSearch('');
        setErrorMsg('');
    }, [open, activeBranchId]);

    useEffect(() => {
        if (!open || !ownerId || !token) return;
        const loadMeta = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setLoadingMeta(true);
                const catRes = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetInventoryCategories_statustrue/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
                });
                const catData = await catRes.json();
                if (HandleUnauthorized(catData, logoutUser, navigate)) return;
                if (catRes.ok && Array.isArray(catData)) {
                    setCategories(catData);
                }
            } catch {
                /* ignore metadata load errors */
            } finally {
                setLoadingMeta(false);
            }
        };
        loadMeta();
    }, [open, ownerId, token, adminPanelBackendPath, logoutUser, navigate]);

    useEffect(() => {
        if (!open || !activeBranchId || scopeType !== 'CUSTOM' || !ownerId || !token) return;
        const loadIngredients = async () => {
            try {
                setLoadingMeta(true);
                const res = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetIngredients/${ownerId}/${activeBranchId}`, {
                    headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
                setBranchIngredients(list.filter((i) => i.status !== false));
            } catch {
                setBranchIngredients([]);
            } finally {
                setLoadingMeta(false);
            }
        };
        loadIngredients();
    }, [open, activeBranchId, scopeType, ownerId, token, adminPanelBackendPath, logoutUser, navigate]);

    const scopeOptions = useMemo(
        () => [
            { label: translations.fullbranch, value: 'FULL_BRANCH' },
            { label: translations.bycategory, value: 'CATEGORY' },
            { label: translations.lowstock, value: 'LOW_STOCK' },
            { label: translations.customselection, value: 'CUSTOM' },
        ],
        [translations]
    );

    const freezeOptions = useMemo(
        () => [
            { label: translations.livedelta, value: 'LIVE_DELTA' },
            { label: translations.snapshot, value: 'SNAPSHOT' },
        ],
        [translations]
    );

    const categoryOptions = useMemo(
        () => (categories || []).map((c) => ({ label: c.categoryname, value: String(c.categoryid) })),
        [categories]
    );

    const filteredIngredients = useMemo(() => {
        const q = ingSearch.trim().toLowerCase();
        if (!q) return branchIngredients;
        return branchIngredients.filter((ing) =>
            String(ing.ingredientname || '').toLowerCase().includes(q) ||
            String(ing.ingredientcode || '').toLowerCase().includes(q) ||
            String(ing.barcode || '').toLowerCase().includes(q)
        );
    }, [branchIngredients, ingSearch]);

    const toggleIngredientId = (ingId) => {
        const num = Number(ingId);
        setSelectedIngredientIds((prev) =>
            prev.includes(num) ? prev.filter((id) => id !== num) : [...prev, num]
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');

        if (!activeBranchId) {
            setErrorMsg(translations.selectbranch);
            return;
        }
        if (scopeType === 'CATEGORY' && !categoryId) {
            setErrorMsg(translations.selectcategory);
            return;
        }
        if (scopeType === 'CUSTOM' && selectedIngredientIds.length === 0) {
            setErrorMsg(translations.selectatleastoneitem);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setSubmitting(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/CreateStockCount/${ownerId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({
                    branchid: Number(activeBranchId),
                    scopeType,
                    categoryid: scopeType === 'CATEGORY' ? Number(categoryId) : null,
                    ingredientIds: scopeType === 'CUSTOM' ? selectedIngredientIds : [],
                    blindCount,
                    freezeMode,
                    notes: notes.trim(),
                }),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (!response.ok) {
                setErrorMsg(data.message || translations.servererror);
                return;
            }

            onCreated?.(data.stockCount);
        } catch {
            setErrorMsg(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    if (!open) return null;

    return (
        <>
            <div
                className="modal fade show delete-modal sc-modal"
                tabIndex="-1"
                role="dialog"
                aria-modal="true"
                aria-labelledby="sc-create-modal-title"
                onClick={() => !submitting && onClose?.()}
            >
                <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 id="sc-create-modal-title" className="modal-title">{translations.startstockcount}</h5>
                            <button type="button" className="btn-close closebtn" onClick={onClose} disabled={submitting} aria-label={translations.close}></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="modal-body">
                                {errorMsg && (
                                    <div className="alert alert-danger py-2 mb-3" role="alert">
                                        {errorMsg}
                                    </div>
                                )}

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.scopetype}</label>
                                        <Dropdown
                                            options={scopeOptions}
                                            selectedValue={scopeType}
                                            onValueChange={(val) => setScopeType(val)}
                                            labelKey="label"
                                            valueKey="value"
                                            showSearch={false}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.freezemode}</label>
                                        <Dropdown
                                            options={freezeOptions}
                                            selectedValue={freezeMode}
                                            onValueChange={(val) => setFreezeMode(val)}
                                            labelKey="label"
                                            valueKey="value"
                                            showSearch={false}
                                        />
                                    </div>
                                </div>

                                {scopeType === 'CATEGORY' && (
                                    <div className="form-group">
                                        <label>
                                            {translations.category} <span className="required-asterisk">*</span>
                                        </label>
                                        <Dropdown
                                            options={categoryOptions}
                                            selectedValue={categoryId}
                                            onValueChange={(val) => setCategoryId(val)}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.selectcategory}
                                        />
                                    </div>
                                )}

                                {scopeType === 'CUSTOM' && (
                                    <div className="sc-custom-ing-box">
                                        <div className="sc-custom-ing-top">
                                            <SearchInput
                                                placeholder={translations.searchPlaceholder}
                                                value={ingSearch}
                                                onChange={(e) => setIngSearch(e.target.value)}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (selectedIngredientIds.length === branchIngredients.length) {
                                                        setSelectedIngredientIds([]);
                                                    } else {
                                                        setSelectedIngredientIds(branchIngredients.map((i) => Number(i.ingredientid)));
                                                    }
                                                }}
                                            >
                                                {selectedIngredientIds.length === branchIngredients.length && branchIngredients.length > 0
                                                    ? translations.cancel
                                                    : translations.allitems}
                                            </button>
                                        </div>
                                        {loadingMeta ? (
                                            <div className="text-center py-3"><CircularProgress size={22} /></div>
                                        ) : (
                                            <div className="sc-custom-ing-list">
                                                {filteredIngredients.map((ing) => {
                                                    const checked = selectedIngredientIds.includes(Number(ing.ingredientid));
                                                    return (
                                                        <label key={ing.ingredientid}>
                                                            <Checkbox
                                                                size="small"
                                                                checked={checked}
                                                                onChange={() => toggleIngredientId(ing.ingredientid)}
                                                            />
                                                            <span>{ing.ingredientname} ({ing.ingredientcode || ing.baseunit})</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="sc-blind-switch-row">
                                    <div>
                                        <div className="sc-switch-title">{translations.blindcount}</div>
                                        <div className="sc-switch-desc">{translations.blindcountdesc}</div>
                                    </div>
                                    <CustomSwitch
                                        checked={blindCount}
                                        onChange={(e) => setBlindCount(e.target.checked)}
                                    />
                                </div>

                                <div className="form-group mb-0">
                                    <label htmlFor="scCreateNotes">{translations.notes}</label>
                                    <input
                                        id="scCreateNotes"
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.notes}
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary cancelbtn" onClick={onClose} disabled={submitting}>
                                    {translations.cancel}
                                </button>
                                <button type="submit" className="btn btn-success submit-btn" disabled={submitting || loadingMeta}>
                                    {submitting ? <CircularProgress size={16} color="inherit" /> : translations.startstockcount}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show modal-backdrop-top sc-modal-backdrop" onClick={() => !submitting && onClose?.()} />
        </>
    );
};

export default CreateStockCountModal;