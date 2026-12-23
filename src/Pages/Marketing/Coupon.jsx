import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import WorkspacePremiumIcon from '@mui/icons-material/WorkspacePremium';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AiCampaignCopyModal from '../../Components/AI/AiCampaignCopyModal';
import { IconButton, Tooltip } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ExportButton from '../Custom/ExportButton';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import Dropdown from '../../Components/Dropdown/Dropdown';
import GetCoupon from '../../Components/Marketing/Coupon/GetCoupon';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import '../../Scss/Marketing/Coupon/coupon.scss';

const Coupon = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { canView, canAdd, canExport } = usePermissions();
    const { hasCouponAccess, hasAiAccess, loading: subLoading } = useSubscriptionModules();
    const [aiCopyOpen, setAiCopyOpen] = useState(false);

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [searchValue, setSearchValue] = useState('');
    const [selectedBusinessId, setSelectedBusinessId] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [businesses, setBusinesses] = useState([]);
    const [exportLoading, setExportLoading] = useState(false);

    useEffect(() => {
        const title = translations.coupons || translations.coupon;
        if (title) document.title = `${title} | ${softwareName}`;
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
        if (!CheckToken(token, logoutUser, navigate) || !ownerId) return;
        const fetchBusinesses = async () => {
            try {
                const res = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (res.ok) {
                    const bList = Array.isArray(data) ? data : (data.businesses || []);
                    setBusinesses(bList);
                }
            } catch {
                /* ignore filter load failure */
            }
        };
        fetchBusinesses();
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate]);

    const businessFilterOptions = useMemo(() => ([
        { businessid: 'all', businessname: translations.allbusinesses || translations.all },
        ...businesses.map((b) => ({ businessid: String(b.businessid), businessname: b.businessname })),
    ]), [businesses, translations]);

    const statusFilterOptions = useMemo(() => ([
        { id: 'all', name: translations.allstatuses || translations.all },
        { id: 'true', name: translations.active },
        { id: 'false', name: translations.inactive },
    ]), [translations]);

    const handleAddNewClick = () => navigate('/Marketing/AddCoupon');

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const params = new URLSearchParams();
            if (selectedBusinessId !== 'all') params.append('businessid', selectedBusinessId);
            if (selectedStatus !== 'all') params.append('status', selectedStatus);
            if (searchValue.trim()) params.append('search', searchValue.trim());

            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Marketing/GetAllCoupons/${ownerId}?${params.toString()}`,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (!response.ok) {
                setWarningMessage(data.message || translations.servererror);
                return;
            }
            const coupons = Array.isArray(data?.coupons) ? data.coupons : [];
            exportTableData({
                format,
                title: translations.coupons || translations.coupon,
                headers: [
                    translations.couponcode,
                    translations.couponname,
                    translations.couponscope,
                    translations.businessname,
                    translations.Branches,
                    translations.discounttype,
                    translations.discountvalue,
                    translations.maxdiscount,
                    translations.minorder,
                    translations.startdate,
                    translations.enddate,
                    translations.couponusage,
                    translations.status,
                ],
                rows: coupons.map((c) => {
                    const branchNames = (c.branchDetails || []).map((b) => b.branchname).filter(Boolean);
                    const branchesDisplay =
                        c.couponLevel === 'branch'
                            ? (branchNames.join(', ') || String((c.branchids || []).length))
                            : translations.allbranches;
                    const discType = c.discounttype === 'percentage' ? translations.percentage : translations.fixed;
                    const discVal = c.discounttype === 'percentage' ? `${c.discountvalue}%` : String(c.discountvalue ?? 0);
                    const maxDisc =
                        c.discounttype === 'percentage' && Number(c.maxdiscountamount) > 0
                            ? String(c.maxdiscountamount)
                            : '-';
                    const minOrder = Number(c.minorderamount) > 0 ? String(c.minorderamount) : '-';
                    const usage = c.usageLimitType === 'limited'
                        ? `${c.usedCount || 0} / ${c.usageLimit}`
                        : `${c.usedCount || 0} / ${translations.unlimited}`;
                    return [
                        c.couponcode,
                        c.couponname,
                        c.couponLevel === 'branch' ? translations.branchlevel : translations.businesslevel,
                        c.businessname || '-',
                        branchesDisplay,
                        discType,
                        discVal,
                        maxDisc,
                        minOrder,
                        c.startDateFormatted || c.startDate || '-',
                        c.endDateFormatted || c.endDate || '-',
                        usage,
                        c.status ? translations.active : translations.inactive,
                    ];
                }),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="Coupon-container">
            <div className="coupon-container">
                <h6 className="coupon-headingname">{translations.coupons || translations.coupon}</h6>
                <div className="coupon-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}

                    {!subLoading && !hasCouponAccess ? (
                        <div className="coupon-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>{translations.couponmodulelockeddesc}</p>
                            <button
                                type="button"
                                className="upgrade-plan-btn"
                                onClick={() => navigate('/System/PlanList')}
                            >
                                {translations.upgradeplan}
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="coupon-header">
                                <div className="search-filter-wrapper">
                                    <SearchInput
                                        placeholder={translations.searchPlaceholder}
                                        value={searchValue}
                                        onChange={(e) => setSearchValue(e.target.value)}
                                    />
                                    <div className="report-filter-bar">
                                        <div className="filter-dropdown-wrapper">
                                            <Dropdown
                                                options={businessFilterOptions}
                                                selectedValue={selectedBusinessId}
                                                onValueChange={(val) => setSelectedBusinessId(val || 'all')}
                                                labelKey="businessname"
                                                valueKey="businessid"
                                                placeholder={translations.allbusinesses || translations.selectbusiness}
                                                showSearch={businesses.length > 5}
                                            />
                                        </div>
                                        <div className="filter-dropdown-wrapper">
                                            <Dropdown
                                                options={statusFilterOptions}
                                                selectedValue={selectedStatus}
                                                onValueChange={(val) => setSelectedStatus(val || 'all')}
                                                labelKey="name"
                                                valueKey="id"
                                                placeholder={translations.allstatuses || translations.status}
                                                showSearch={false}
                                            />
                                        </div>
                                        {(canView('couponUsageReport') || canView('coupon')) && (
                                            <Tooltip title={translations.couponusagereport} arrow>
                                                <IconButton
                                                    className="coupon-report-btn"
                                                    aria-label={translations.couponusagereport}
                                                    onClick={() => navigate('/Report/CouponUsageReport')}
                                                >
                                                    <AssessmentOutlinedIcon />
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                    </div>
                                </div>

                                <div className="coupon-header-actions">
                                    {hasAiAccess && canView('aiCopilot') && (
                                        <button
                                            type="button"
                                            className="ai-inline-helper-btn"
                                            onClick={() => setAiCopyOpen(true)}
                                        >
                                            <AutoAwesomeIcon sx={{ fontSize: 16 }} />
                                            {translations.aicampaigncopy}
                                        </button>
                                    )}
                                    {canAdd('coupon') && (
                                        <button
                                            type="button"
                                            className="add-new-btn"
                                            onClick={handleAddNewClick}
                                        >
                                            {translations.addNew}
                                        </button>
                                    )}
                                    {canExport('coupon') && (
                                        <ExportButton onExport={handleExport} disabled={exportLoading} />
                                    )}
                                </div>
                            </div>

                            <GetCoupon
                                searchValue={searchValue}
                                businessFilter={selectedBusinessId}
                                statusFilter={selectedStatus}
                            />
                            <AiCampaignCopyModal
                                isOpen={aiCopyOpen}
                                onClose={() => setAiCopyOpen(false)}
                                onUseCouponCode={() => {
                                    setAiCopyOpen(false);
                                    navigate('/Marketing/AddCoupon');
                                }}
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Coupon;