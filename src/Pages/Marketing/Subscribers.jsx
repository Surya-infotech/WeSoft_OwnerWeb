import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import GetSubscribers from '../../Components/Marketing/Subscribers/GetSubscribers';
import Dropdown from '../../Components/Dropdown/Dropdown';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import { useAuth } from '../../Middleware/Auth';
import AlertMessage from '../Custom/AlertMessage';
import ExportButton from '../Custom/ExportButton';
import SearchInput from '../Custom/SearchInput';
import WarningModal from '../Custom/WarningModal';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import '../../Scss/Marketing/Subscribers/subscribers.scss';

const Subscribers = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations = {} } = useLanguage();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [searchValue, setSearchValue] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [exportLoading, setExportLoading] = useState(false);
    const [emailAllTrigger, setEmailAllTrigger] = useState(0);

    const { logoutUser, ownerId, isManager } = useAuth();
    const { canExport } = usePermissions();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const statusOptions = useMemo(() => [
        { value: 'all', label: translations.all },
        { value: 'Subscribed', label: translations.subscribed },
        { value: 'Unsubscribed', label: translations.unsubscribed },
    ], [translations]);

    useEffect(() => {
        if (isManager) {
            navigate('/Home/Dashboard', { replace: true });
        }
    }, [isManager, navigate]);

    useEffect(() => {
        if (translations.Subscribers) {
            document.title = translations.Subscribers + ' | ' + softwareName;
        }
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

    if (isManager) return null;

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);

        try {
            const params = new URLSearchParams();
            params.append('all', 'true');
            if (searchValue && searchValue.trim()) params.append('search', searchValue.trim());
            if (filterStatus && filterStatus !== 'all') params.append('status', filterStatus);

            const url = `${adminPanelBackendPath}/Owner/Marketing/GetSubscribers/${ownerId}?${params.toString()}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }

            if (!response.ok) {
                setWarningMessage(data.message || translations.servererror);
                setExportLoading(false);
                return;
            }

            const subscribersList = Array.isArray(data) ? data : (data.subscribers || []);

            exportTableData({
                format,
                title: translations.newslettersubscribers || translations.Subscribers,
                headers: [
                    translations.email,
                    translations.businessname,
                    translations.status,
                    translations.subscribeddate,
                ],
                rows: subscribersList.map((s) => {
                    const isSubscribed = (s.status || 'Subscribed').toLowerCase() === 'subscribed';
                    return [
                        s.email || '',
                        s.businessname || '',
                        isSubscribed ? translations.subscribed : translations.unsubscribed,
                        s.createdAt || '',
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
        <div className="Subscribers-container">
            <div className="subscribers-container">
                <h6 className="subscribers-headingname">
                    {translations.Subscribers}
                </h6>

                <div className="subscribers-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}

                    <div className="subscribers-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        selectedValue={filterStatus}
                                        onValueChange={(val) => setFilterStatus(val)}
                                        options={statusOptions}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.all}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn-email-all"
                            onClick={() => setEmailAllTrigger((prev) => prev + 1)}
                            title="Broadcast email to all newsletter subscribers"
                        >
                            <MailOutlineIcon fontSize="small" />
                            <span>{translations.EmailAll}</span>
                        </button>

                        {canExport && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>

                    <GetSubscribers
                        searchValue={searchValue}
                        filterStatus={filterStatus}
                        emailAllTrigger={emailAllTrigger}
                    />
                </div>
            </div>
        </div>
    );
};

export default Subscribers;
