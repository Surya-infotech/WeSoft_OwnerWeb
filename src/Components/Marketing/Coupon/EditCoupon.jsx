import { useEffect, useMemo, useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useNavigate, useParams } from 'react-router-dom';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import FormSkeleton from '../../../Pages/Custom/FormSkeleton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import MultiDropdown from '../../Dropdown/MultiDropdown';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import usePermissions from '../../../Hooks/usePermissions';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import {
    MAX_DESCRIPTION_LENGTH,
    handleIntegerKeyDown,
    handleIntegerInputChange,
    handleDecimalKeyDown,
    handleDiscountInputChange,
    parseIsoDate,
    formatDateToIso,
    formatBranchOptions,
    getChannelOptions,
    getOrderTypeOptions,
    validateCouponForm,
    getCouponActivationError,
    buildCouponPayload,
} from '../../../utils/couponFormUtils';
import '../../../Scss/Marketing/Coupon/addcoupon.scss';

const EditCoupon = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { isManager, branchId: managerBranchId } = usePermissions();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const [businesses, setBusinesses] = useState([]);
    const [branches, setBranches] = useState([]);

    const [couponLevel, setCouponLevel] = useState('business');
    const [selectedBusinessId, setSelectedBusinessId] = useState('');
    const [selectedBranchIds, setSelectedBranchIds] = useState([]);
    const [couponcode, setCouponcode] = useState('');
    const [couponname, setCouponname] = useState('');
    const [description, setDescription] = useState('');
    const [discounttype, setDiscounttype] = useState('percentage');
    const [discountvalue, setDiscountvalue] = useState('');
    const [maxdiscountamount, setMaxdiscountamount] = useState('');
    const [minorderamount, setMinorderamount] = useState('');
    const [startDateObj, setStartDateObj] = useState(null);
    const [endDateObj, setEndDateObj] = useState(null);
    const [usageLimitType, setUsageLimitType] = useState('unlimited');
    const [usageLimit, setUsageLimit] = useState('');
    const [perCustomerLimit, setPerCustomerLimit] = useState('');
    const [selectedChannels, setSelectedChannels] = useState([]);
    const [selectedOrderTypes, setSelectedOrderTypes] = useState([]);
    const [showOnFrontend, setShowOnFrontend] = useState(true);
    const [status, setStatus] = useState(true);
    const [usedCount, setUsedCount] = useState(0);
    const [ownerTimeZone, setOwnerTimeZone] = useState('UTC');

    useEffect(() => {
        if (translations.editcoupon) {
            document.title = `${translations.editcoupon} | ${softwareName}`;
        }
    }, [translations.editcoupon, softwareName]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate) || !ownerId || !id) return;

        const loadCouponDetails = async () => {
            setLoading(true);
            try {
                const [bRes, brRes, cRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, {
                        method: 'GET',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                        method: 'GET',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    }),
                    fetch(`${adminPanelBackendPath}/Owner/Marketing/GetAllCoupons/${ownerId}`, {
                        method: 'GET',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    }),
                ]);

                const [bData, brData, cData] = await Promise.all([bRes.json(), brRes.json(), cRes.json()]);
                if (HandleUnauthorized(bData, logoutUser, navigate)) return;
                if (HandleUnauthorized(brData, logoutUser, navigate)) return;
                if (HandleUnauthorized(cData, logoutUser, navigate)) return;

                const bList = bRes.ok ? (Array.isArray(bData) ? bData : (bData.businesses || [])) : [];
                const brList = brRes.ok ? (Array.isArray(brData) ? brData : (brData.branches || [])) : [];
                setBusinesses(bList);
                setBranches(formatBranchOptions(brList, bList));

                if (cRes.ok) {
                    const found = (cData?.coupons || []).find(
                        (c) => String(c._id) === String(id) || String(c.couponid) === String(id)
                    );
                    if (!found) {
                        navigate('/Marketing/Coupons', { state: { warning: translations.couponnotfound } });
                        return;
                    }
                    setCouponLevel(found.couponLevel || 'business');
                    setSelectedBusinessId(String(found.businessid ?? ''));
                    setSelectedBranchIds((found.branchids || []).map((bId) => Number(bId)));
                    setCouponcode(found.couponcode || '');
                    setCouponname(found.couponname || '');
                    setDescription(found.description || '');
                    setDiscounttype(found.discounttype || 'percentage');
                    setDiscountvalue(found.discountvalue != null ? String(found.discountvalue) : '');
                    setMaxdiscountamount(found.maxdiscountamount != null ? String(found.maxdiscountamount) : '');
                    setMinorderamount(found.minorderamount != null ? String(found.minorderamount) : '');
                    setStartDateObj(parseIsoDate(found.startDate));
                    setEndDateObj(parseIsoDate(found.endDate));
                    setUsageLimitType(found.usageLimitType || 'unlimited');
                    setUsageLimit(
                        found.usageLimit != null && Number.isFinite(Number(found.usageLimit))
                            ? String(Math.trunc(Number(found.usageLimit)))
                            : ''
                    );
                    setPerCustomerLimit(
                        found.perCustomerLimit != null && Number.isFinite(Number(found.perCustomerLimit))
                            ? String(Math.trunc(Number(found.perCustomerLimit)))
                            : ''
                    );
                    setSelectedChannels(Array.isArray(found.channels) ? found.channels : []);
                    setSelectedOrderTypes(Array.isArray(found.ordertypes) ? found.ordertypes : []);
                    setShowOnFrontend(found.showOnFrontend !== undefined ? Boolean(found.showOnFrontend) : true);
                    setStatus(found.status !== undefined ? Boolean(found.status) : true);
                    setUsedCount(Number(found.usedCount || 0));
                    if (cData?.timeZone) {
                        setOwnerTimeZone(cData.timeZone);
                    }
                } else {
                    setWarningMessage(cData?.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        loadCouponDetails();
    }, [adminPanelBackendPath, id, logoutUser, navigate, ownerId, token, translations.couponnotfound, translations.servererror]);

    const businessBranches = useMemo(
        () => branches.filter((b) => !selectedBusinessId || Number(b.businessid) === Number(selectedBusinessId)),
        [branches, selectedBusinessId]
    );

    const selectedBranchObjects = useMemo(
        () => businessBranches.filter((b) => selectedBranchIds.includes(Number(b.branchid))),
        [businessBranches, selectedBranchIds]
    );

    const channelOptions = useMemo(() => getChannelOptions(translations), [translations]);
    const selectedChannelObjects = useMemo(
        () => channelOptions.filter((ch) => selectedChannels.includes(ch.id)),
        [channelOptions, selectedChannels]
    );

    const orderTypeOptions = useMemo(() => getOrderTypeOptions(translations), [translations]);
    const selectedOrderTypeObjects = useMemo(
        () => orderTypeOptions.filter((ot) => selectedOrderTypes.includes(ot.id)),
        [orderTypeOptions, selectedOrderTypes]
    );

    const discountTypeOptions = useMemo(() => ([
        { id: 'percentage', name: translations.percentage },
        { id: 'fixed', name: translations.fixed },
    ]), [translations]);

    const usageLimitOptions = useMemo(() => ([
        { id: 'unlimited', name: translations.unlimited },
        { id: 'limited', name: translations.limited },
    ]), [translations]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;

        const validation = validateCouponForm({
            couponcode,
            couponname,
            selectedBusinessId,
            couponLevel,
            selectedBranchIds,
            discounttype,
            discountvalue,
            startDateObj,
            endDateObj,
            translations,
        });

        if (!validation.valid) {
            setWarningMessage(validation.error);
            setShowWarning(true);
            return;
        }

        const activationError = getCouponActivationError({
            endDate: validation.formattedEndDate,
            usageLimitType,
            usageLimit,
            usedCount,
            status,
            timeZone: ownerTimeZone,
            translations,
        });

        if (activationError) {
            setWarningMessage(activationError);
            setShowWarning(true);
            return;
        }

        const payload = buildCouponPayload({
            selectedBusinessId,
            cleanCode: validation.cleanCode,
            couponname,
            description,
            couponLevel,
            selectedBranchIds,
            selectedOrderTypes,
            selectedChannels,
            discounttype,
            numericVal: validation.numericVal,
            maxdiscountamount,
            minorderamount,
            formattedStartDate: validation.formattedStartDate,
            formattedEndDate: validation.formattedEndDate,
            usageLimitType,
            usageLimit,
            perCustomerLimit,
            showOnFrontend,
            status,
        });

        setSubmitting(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/UpdateCoupon/${ownerId}/${id}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify(payload),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Marketing/Coupons', {
                    state: { message: translations.updatecouponsuccessfull },
                });
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancel = () => navigate('/Marketing/Coupons');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddCoupon-container">
                <div className="Addcoupon-container">
                    <h6 className="Addcoupon-headingname">{translations.editcoupon}</h6>
                    <div className="Addcoupon-form-container">
                        {loading ? (
                            <FormSkeleton fields={8} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.couponscope} <span className="text-danger">*</span></label>
                                        <div className="radio-group">
                                            {!isManager && (
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="couponLevel"
                                                        value="business"
                                                        checked={couponLevel === 'business'}
                                                        onChange={() => {
                                                            setCouponLevel('business');
                                                            setSelectedBranchIds([]);
                                                        }}
                                                    />
                                                    {translations.businesslevel}
                                                </label>
                                            )}
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="couponLevel"
                                                    value="branch"
                                                    checked={couponLevel === 'branch'}
                                                    onChange={() => setCouponLevel('branch')}
                                                />
                                                {translations.branchlevel}
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.businessname} <span className="text-danger">*</span></>}
                                            options={businesses}
                                            selectedValue={selectedBusinessId}
                                            onValueChange={(val) => {
                                                setSelectedBusinessId(String(val || ''));
                                                setSelectedBranchIds([]);
                                            }}
                                            labelKey="businessname"
                                            valueKey="businessid"
                                            placeholder={translations.selectbusiness}
                                            disabled={isManager && managerBranchId != null}
                                        />
                                    </div>
                                </div>

                                {couponLevel === 'branch' && (
                                    <div className="form-row">
                                        <div className="form-group">
                                            <MultiDropdown
                                                label={<>{translations.Branches} <span className="text-danger">*</span></>}
                                                options={businessBranches}
                                                selectedValue={selectedBranchObjects}
                                                onValueChange={(items) =>
                                                    setSelectedBranchIds((items || []).map((b) => Number(b.branchid)))
                                                }
                                                labelKey="displayLabel"
                                                valueKey="branchid"
                                                placeholder={translations.selectbranch}
                                            />
                                        </div>
                                        <div className="form-group empty-group"></div>
                                    </div>
                                )}

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="couponname">{translations.couponname} <span className="text-danger">*</span></label>
                                        <input
                                            type="text"
                                            id="couponname"
                                            className="form-control"
                                            autoComplete="off"
                                            placeholder={translations.entercouponname}
                                            value={couponname}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                if (v.length === 1 && v === ' ') return;
                                                setCouponname(v);
                                            }}
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="couponcode">{translations.couponcode} <span className="text-danger">*</span></label>
                                        <input
                                            type="text"
                                            id="couponcode"
                                            className="form-control"
                                            autoComplete="off"
                                            placeholder={translations.entercouponcode}
                                            value={couponcode}
                                            onChange={(e) => setCouponcode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.discounttype} <span className="text-danger">*</span></label>
                                        <div className="radio-group">
                                            {discountTypeOptions.map((opt) => (
                                                <label key={opt.id} className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="discounttype"
                                                        value={opt.id}
                                                        checked={discounttype === opt.id}
                                                        onChange={() => {
                                                            setDiscounttype(opt.id);
                                                            if (opt.id === 'percentage' && discountvalue !== '' && Number(discountvalue) > 100) {
                                                                setDiscountvalue('100');
                                                            }
                                                        }}
                                                    />
                                                    {opt.name}
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="discountvalue">
                                            {translations.discountvalue}
                                            {discounttype === 'percentage' && <span className="percentage-sign"> (%)</span>}{' '}
                                            <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            id="discountvalue"
                                            className="form-control"
                                            step="0.01"
                                            min="0.01"
                                            max={discounttype === 'percentage' ? '100' : undefined}
                                            autoComplete="off"
                                            placeholder={translations.entercouponamount}
                                            value={discountvalue}
                                            onKeyDown={handleDecimalKeyDown}
                                            onChange={(e) => handleDiscountInputChange(e, discounttype, discountvalue, setDiscountvalue)}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    {discounttype === 'percentage' ? (
                                        <>
                                            <div className="form-group">
                                                <label htmlFor="maxdiscountamount">{translations.maxdiscount}</label>
                                                <input
                                                    type="number"
                                                    id="maxdiscountamount"
                                                    className="form-control"
                                                    step="0.01"
                                                    min="0"
                                                    autoComplete="off"
                                                    placeholder={translations.maxdiscountplaceholder}
                                                    value={maxdiscountamount}
                                                    onChange={(e) => setMaxdiscountamount(e.target.value)}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="minorderamount">{translations.minorderamount}</label>
                                                <input
                                                    type="number"
                                                    id="minorderamount"
                                                    className="form-control"
                                                    step="0.01"
                                                    min="0"
                                                    autoComplete="off"
                                                    placeholder={translations.minorderplaceholder}
                                                    value={minorderamount}
                                                    onChange={(e) => setMinorderamount(e.target.value)}
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="form-group">
                                                <label htmlFor="minorderamount">{translations.minorderamount}</label>
                                                <input
                                                    type="number"
                                                    id="minorderamount"
                                                    className="form-control"
                                                    step="0.01"
                                                    min="0"
                                                    autoComplete="off"
                                                    placeholder={translations.minorderplaceholder}
                                                    value={minorderamount}
                                                    onChange={(e) => setMinorderamount(e.target.value)}
                                                />
                                            </div>
                                            <div className="form-group empty-group"></div>
                                        </>
                                    )}
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="couponStartDate">{translations.startdate} <span className="text-danger">*</span></label>
                                        <DatePicker
                                            id="couponStartDate"
                                            name="startDate"
                                            selected={startDateObj}
                                            onChange={(date) => setStartDateObj(date)}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.startdateplaceholder}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="couponEndDate">{translations.enddate} <span className="text-danger">*</span></label>
                                        <DatePicker
                                            id="couponEndDate"
                                            name="endDate"
                                            selected={endDateObj}
                                            onChange={(date) => setEndDateObj(date)}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.enddateplaceholder}
                                            minDate={startDateObj}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.usagelimit}</label>
                                        <div className="radio-group">
                                            {usageLimitOptions.map((opt) => (
                                                <label key={opt.id} className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="usageLimitType"
                                                        value={opt.id}
                                                        checked={usageLimitType === opt.id}
                                                        onChange={() => setUsageLimitType(opt.id)}
                                                    />
                                                    {opt.name}
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    {usageLimitType === 'limited' ? (
                                        <div className="form-group">
                                            <label htmlFor="usageLimit">{translations.totalusagelimit} <span className="text-danger">*</span></label>
                                            <input
                                                type="number"
                                                id="usageLimit"
                                                className="form-control"
                                                min="1"
                                                step="1"
                                                inputMode="numeric"
                                                pattern="[0-9]*"
                                                autoComplete="off"
                                                placeholder={translations.totalusagelimitplaceholder}
                                                value={usageLimit}
                                                onKeyDown={handleIntegerKeyDown}
                                                onChange={(e) => handleIntegerInputChange(e, setUsageLimit)}
                                                required
                                            />
                                        </div>
                                    ) : (
                                        <div className="form-group empty-group"></div>
                                    )}
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="perCustomerLimit">{translations.percustomerlimit}</label>
                                        <input
                                            type="number"
                                            id="perCustomerLimit"
                                            className="form-control"
                                            min="0"
                                            step="1"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            autoComplete="off"
                                            placeholder={translations.percustomerlimitplaceholder}
                                            value={perCustomerLimit}
                                            onKeyDown={handleIntegerKeyDown}
                                            onChange={(e) => handleIntegerInputChange(e, setPerCustomerLimit)}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.showonfrontend}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={showOnFrontend}
                                                onChange={() => setShowOnFrontend((p) => !p)}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <MultiDropdown
                                            label={translations.channels}
                                            options={channelOptions}
                                            selectedValue={selectedChannelObjects}
                                            onValueChange={(items) =>
                                                setSelectedChannels((items || []).map((item) => item.id))
                                            }
                                            labelKey="label"
                                            valueKey="id"
                                            placeholder={translations.allchannels}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <MultiDropdown
                                            label={translations.ordertypes}
                                            options={orderTypeOptions}
                                            selectedValue={selectedOrderTypeObjects}
                                            onValueChange={(items) =>
                                                setSelectedOrderTypes((items || []).map((item) => item.id))
                                            }
                                            labelKey="label"
                                            valueKey="id"
                                            placeholder={translations.all}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="coupondesc">{translations.description}</label>
                                        <textarea
                                            id="coupondesc"
                                            className="form-control"
                                            rows={2}
                                            autoComplete="off"
                                            maxLength={MAX_DESCRIPTION_LENGTH}
                                            placeholder={translations.descriptionplaceholder}
                                            value={description}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                if (v.length === 1 && v === ' ') return;
                                                setDescription(v.slice(0, MAX_DESCRIPTION_LENGTH));
                                            }}
                                        />
                                        <div className={`description-counter ${description.length >= MAX_DESCRIPTION_LENGTH ? 'max-reached' : ''}`}>
                                            {description.length}/{MAX_DESCRIPTION_LENGTH}
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={status}
                                                onChange={() => {
                                                    const nextStatus = !status;
                                                    if (nextStatus) {
                                                        const activationError = getCouponActivationError({
                                                            endDate: formatDateToIso(endDateObj),
                                                            usageLimitType,
                                                            usageLimit,
                                                            usedCount,
                                                            status: true,
                                                            timeZone: ownerTimeZone,
                                                            translations,
                                                        });
                                                        if (activationError) {
                                                            setWarningMessage(activationError);
                                                            setShowWarning(true);
                                                            return;
                                                        }
                                                    }
                                                    setStatus(nextStatus);
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="button-group">
                                    <button
                                        type="button"
                                        className="btn btn-secondary cancelbtn"
                                        onClick={handleCancel}
                                        disabled={submitting}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-success submit-btn"
                                        disabled={submitting}
                                    >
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

export default EditCoupon;
