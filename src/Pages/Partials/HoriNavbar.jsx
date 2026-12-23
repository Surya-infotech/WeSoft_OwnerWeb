import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonIcon from '@mui/icons-material/Person';
import LockResetIcon from '@mui/icons-material/LockReset';
import HistoryIcon from '@mui/icons-material/History';
import HomeIcon from '@mui/icons-material/Home';
import SettingsIcon from '@mui/icons-material/Settings';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import BoltIcon from '@mui/icons-material/Bolt';
import LeaderboardIcon from '@mui/icons-material/Leaderboard';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import StorefrontIcon from '@mui/icons-material/Storefront';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import SupportAgentIcon from '@mui/icons-material/SupportAgent';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { isOwnerNavLinkActive } from '../../utils/navActiveMatchers';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Flag from 'react-world-flags';
import profilePlaceholder from '../../asset/profileplaceholder.png';
import { useAuth } from '../../Middleware/Auth';
import { getLanguageOptions, resolveInitialLanguage } from '../../constants/languages';
import '../../Scss/Pages/Partials/horinavbar.scss';
import { useLanguage } from '../../Context/useLanguage';
import Dropdown from '../../Components/Dropdown/Dropdown';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import usePermissions from '../../Hooks/usePermissions';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';

const HoriNavbar = () => {
    const {
        branches,
        businesses,
        fiscalYears,
        selectedBranch,
        selectedBusiness,
        selectedFiscalYear,
        setSelectedBranch,
        setSelectedBusiness,
        setSelectedFiscalYear
    } = useBranchFiscal();

    const { canView, isManager } = usePermissions();
    const { hasAiAccess } = useSubscriptionModules();

    const location = useLocation();
    const navigate = useNavigate();
    const currentPath = location.pathname;

    const isSpendDetailPath =
        currentPath.toLowerCase().startsWith('/report/supplierspenddetail') ||
        currentPath.toLowerCase().startsWith('/finance/supplierstatement') ||
        currentPath.toLowerCase().startsWith('/report/supplierstatement');

    const branchPages = [
        '/',
        '/Home/Dashboard',
        '/Home/POS',
        '/Home/KOT',
        '/Home/Order',
        '/Home/TableReservation',
        '/HRMS',
        '/HRMS/Employee',
        '/HRMS/Attendance',
        '/HRMS/Shifts',
        '/HRMS/ShiftTemplates',
        '/HRMS/Payroll',
        '/ManageTables/Tables',
        '/Home/TableOrders',
        '/Report/RevenueReport',
        '/Report/DateWiseReport',
        '/Report/ItemWiseReport',
        '/Report/CategoryWiseReport',
        '/Report/TaxWiseReport',
        '/Report/PaymentModeReport',
        '/Report/OrderTypeWiseReport',
        '/Report/HourlyReport',
        '/Report/Review',
        '/Report/DayCloseReport',
        '/Report/AdditionalChargesReport',
        '/Report/TableUtilizationReport',
        '/Report/MenuEngineeringReport',
        '/Report/CustomerFrequencyReport',
        '/Report/CustomerRetentionReport',
        '/Report/OrderCancellationReport',
        '/Report/DriverPerformanceReport',
        '/Report/ReservationAnalyticsReport',
        '/Report/WastageReport',
        '/Report/ProfitAndLossReport',
        '/Report/StaffPerformanceReport',
        '/Report/KitchenSpeedReport',
        '/Report/ExpenseAndIncomeReport',
        '/Inventory/Adjustments',
        '/Inventory/StockCounts',
        '/Inventory/Purchases',
        '/Inventory/Transfers',
        '/Inventory/Dashboard',
        '/Report/StockBalanceReport',
        '/Report/StockLedgerReport',
        '/Inventory/Ingredients',
        '/Finance/IncomeExpenses',
        '/Finance/GatewayTransactions',
        '/Report/GatewayTransactionsReport',
        '/Asset/Assets',
        '/Asset/Maintenance',
        '/Asset/Transfers',
        '/Report/AssetValuationReport',
        '/Report/AssetMaintenanceReport',
        '/Report/AssetTransferReport',
        '/Report/APAgingReport',
        '/Report/SupplierSpendReport',
        '/Report/LowStockReport',
        '/Report/FoodCostVarianceReport',
        '/Report/FinanceReport',
        '/Report/LoyaltyReport',
        '/Report/GiftCardLiabilityReport',
        '/Report/CashbackWalletReport',
        '/AI',
        '/AI/Insights'
    ];

    const fiscalYearPages = [
        '/',
        '/Home/Dashboard',
        '/Home/Order',
        '/Home/TableReservation',
        '/Report/RevenueReport',
        '/Report/DateWiseReport',
        '/Report/ItemWiseReport',
        '/Report/CategoryWiseReport',
        '/Report/TaxWiseReport',
        '/Report/PaymentModeReport',
        '/Report/OrderTypeWiseReport',
        '/Report/HourlyReport',
        '/Report/Review',
        '/Report/BranchWiseReport',
        '/Report/DayCloseReport',
        '/Report/AdditionalChargesReport',
        '/Report/TableUtilizationReport',
        '/Report/MenuEngineeringReport',
        '/Report/CustomerFrequencyReport',
        '/Report/CustomerRetentionReport',
        '/Report/OrderCancellationReport',
        '/Report/DriverPerformanceReport',
        '/Report/ReservationAnalyticsReport',
        '/Report/WastageReport',
        '/Report/ProfitAndLossReport',
        '/Report/StaffPerformanceReport',
        '/Report/KitchenSpeedReport',
        '/Report/ExpenseAndIncomeReport',
        '/Finance/IncomeExpenses',
        '/Finance/GatewayTransactions',
        '/Report/GatewayTransactionsReport',
        '/Asset/Maintenance',
        '/Asset/Transfers',
        '/Report/AssetMaintenanceReport',
        '/Report/AssetTransferReport',
        '/Report/APAgingReport',
        '/Report/SupplierSpendReport',
        '/Report/LowStockReport',
        '/Report/StockLedgerReport',
        '/Inventory/Purchases',
        '/Inventory/Transfers',
        '/Inventory/Adjustments',
        '/Inventory/StockCounts',
        '/Report/LoyaltyReport',
        '/Report/FinanceReport',
        '/Report/GiftCardLiabilityReport',
        '/Report/CashbackWalletReport',
        '/AI',
        '/AI/Insights'
    ];

    const businessPages = [
        '/Marketing/Rewards',
        '/Marketing/GiftCards',
        '/Marketing/Cashback',
    ];

    const normalizedPath = (currentPath || '').replace(/\/+$/, '').toLowerCase();
    const isCustomer360Path = /^\/management\/customer\/[^/]+$/i.test(normalizedPath);
    const showBranchDropdown = isSpendDetailPath || isCustomer360Path || branchPages.some(p => p.toLowerCase() === normalizedPath);
    const showBusinessDropdown = businessPages.some(p => p.toLowerCase() === normalizedPath);
    const showFiscalYearDropdown = isSpendDetailPath || fiscalYearPages.some(p => p.toLowerCase() === normalizedPath);

    const [isDropdownVisible, setDropdownVisible] = useState(false);
    const [isLanguageDropdownVisible, setLanguageDropdownVisible] = useState(false);
    const [isQuickMenuVisible, setQuickMenuVisible] = useState(false);
    const [isNotificationVisible, setNotificationVisible] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const { language, translations, isRtl, changeLanguage } = useLanguage();
    const [selectedLanguage, setSelectedLanguage] = useState(() => language || resolveInitialLanguage());

    useEffect(() => {
        if (language) {
            setSelectedLanguage(language);
        }
    }, [language]);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const { ownerId, employeeId, token: authToken } = useAuth();
    const token = authToken || localStorage.getItem(managerTokenName) || localStorage.getItem(adminTokenName);
    const [ownerProfileImage, setOwnerProfileImage] = useState(profilePlaceholder);
    const homeNavlink = import.meta.env.VITE_HOME_URL;

    const getFullscreenElement = () =>
        document.fullscreenElement ?? document.webkitFullscreenElement ?? null;

    const [isFullscreen, setIsFullscreen] = useState(() => !!getFullscreenElement());

    const languages = getLanguageOptions();

    const quickLinks = useMemo(
        () => [
            { to: '/Home/Dashboard', label: translations.Dashboard, Icon: LeaderboardIcon, show: true },
            { to: '/Home/POS', label: translations.POS, Icon: PointOfSaleIcon, show: true },
            { to: '/Home/Order', label: translations.Order, Icon: ReceiptLongIcon, show: canView('order') },
            { to: '/Management/Business', label: translations.Business, Icon: StorefrontIcon, show: !isManager },
            { to: '/Report/RevenueReport', label: translations.RevenueReports, Icon: TrendingUpIcon, show: canView('revenueReports') },
            { to: '/System/Setting', label: translations.Setting, Icon: SettingsIcon, show: true },
        ].filter(item => item.show),
        [translations, canView, isManager],
    );

    const toggleDropdown = () => {
        setQuickMenuVisible(false);
        setLanguageDropdownVisible(false);
        setNotificationVisible(false);
        setDropdownVisible((prev) => !prev);
    };
    const toggleLanguageDropdown = () => {
        setDropdownVisible(false);
        setQuickMenuVisible(false);
        setNotificationVisible(false);
        setLanguageDropdownVisible(!isLanguageDropdownVisible);
    };
    const toggleQuickMenu = () => {
        setDropdownVisible(false);
        setLanguageDropdownVisible(false);
        setNotificationVisible(false);
        setQuickMenuVisible((prev) => !prev);
    };

    const fetchNotifications = useCallback(async () => {
        if (!token || !adminPanelBackendPath) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/General/notifications`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setNotifications((data.notifications || []).slice(0, 10));
                    setUnreadCount(data.unreadCount || 0);
                }
            }
        } catch (err) {
            console.error('[Notifications] Error fetching notifications:', err);
        }
    }, [token, adminPanelBackendPath]);

    useEffect(() => {
        fetchNotifications();
        const handlePush = () => fetchNotifications();
        window.addEventListener('savoryops_notification_received', handlePush);
        const interval = setInterval(fetchNotifications, 60000);
        return () => {
            window.removeEventListener('savoryops_notification_received', handlePush);
            clearInterval(interval);
        };
    }, [fetchNotifications]);

    const handleNotificationClick = async (item) => {
        if (!item.isRead) {
            try {
                await fetch(`${adminPanelBackendPath}/General/notifications/read/${item._id}`, {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                });
                setNotifications((prev) =>
                    prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
                );
                setUnreadCount((prev) => Math.max(0, prev - 1));
            } catch (err) {
                console.error('[Notifications] Error marking as read:', err);
            }
        }
        setNotificationVisible(false);
        if (item.url) {
            navigate(item.url);
        }
    };

    const toggleNotification = () => {
        setDropdownVisible(false);
        setLanguageDropdownVisible(false);
        setQuickMenuVisible(false);
        if (!isNotificationVisible) {
            fetchNotifications();
        }
        setNotificationVisible((prev) => !prev);
    };

    const handleLanguageSelect = (selectedLang) => {
        setSelectedLanguage(selectedLang.name);
        changeLanguage(selectedLang.name);
        setLanguageDropdownVisible(false);
        setNotificationVisible(false);
        window.location.reload();
    };

    const handleDropdownSelect = () => {
        setDropdownVisible(false);
        setNotificationVisible(false);
    };
    const handleQuickLinkSelect = () => {
        setQuickMenuVisible(false);
        setNotificationVisible(false);
    };

    const handleClickOutside = (event) => {
        const languageDropdown = document.querySelector('.language-dropdown');
        const profileSection = document.querySelector('.profile-section');
        const profileDropdown = document.querySelector('.profile-dropdown-menu');
        const quickSection = document.querySelector('.quick-menu-section');
        const quickDropdown = document.querySelector('.quick-dropdown-menu');
        const notificationSection = document.querySelector('.notification-section');
        const notificationDropdown = document.querySelector('.notification-dropdown-menu');

        if (languageDropdown && !languageDropdown.contains(event.target)) {
            setLanguageDropdownVisible(false);
        }
        if (
            profileDropdown &&
            !profileDropdown.contains(event.target) &&
            profileSection &&
            !profileSection.contains(event.target)
        ) {
            setDropdownVisible(false);
        }
        if (
            quickDropdown &&
            !quickDropdown.contains(event.target) &&
            quickSection &&
            !quickSection.contains(event.target)
        ) {
            setQuickMenuVisible(false);
        }
        if (
            notificationDropdown &&
            !notificationDropdown.contains(event.target) &&
            notificationSection &&
            !notificationSection.contains(event.target)
        ) {
            setNotificationVisible(false);
        }
    };

    useEffect(() => {
        if (isDropdownVisible || isLanguageDropdownVisible || isQuickMenuVisible || isNotificationVisible) {
            document.addEventListener('mousedown', handleClickOutside);
        } else {
            document.removeEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isDropdownVisible, isLanguageDropdownVisible, isQuickMenuVisible, isNotificationVisible]);

    useEffect(() => {
        const syncFullscreen = () => setIsFullscreen(!!getFullscreenElement());
        document.addEventListener('fullscreenchange', syncFullscreen);
        document.addEventListener('webkitfullscreenchange', syncFullscreen);
        return () => {
            document.removeEventListener('fullscreenchange', syncFullscreen);
            document.removeEventListener('webkitfullscreenchange', syncFullscreen);
        };
    }, []);

    const handleFullscreenToggle = async () => {
        const root = document.documentElement;
        try {
            if (getFullscreenElement()) {
                if (document.exitFullscreen) await document.exitFullscreen();
                else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
            } else if (root.requestFullscreen) {
                await root.requestFullscreen();
            } else if (root.webkitRequestFullscreen) {
                await root.webkitRequestFullscreen();
            }
        } catch {
            /* User denied, API unsupported, or not allowed from this context */
        }
    };

    useEffect(() => {
        const fetchProfileImage = async () => {
            try {
                if (!token) return;
                const endpoint = (isManager && employeeId)
                    ? `${adminPanelBackendPath}/General/manager/GetManagerDetails/${employeeId}`
                    : (ownerId ? `${adminPanelBackendPath}/General/owner/GetownerDetails/${ownerId}` : null);

                if (!endpoint) return;

                const response = await fetch(endpoint, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const data = await response.json();
                const profileImg = data?.manager?.profileimage || data?.owner?.profileimage;
                if (profileImg) setOwnerProfileImage(profileImg);
            } catch (error) {
                console.log('Error fetching profile image:', error);
            }
        };

        fetchProfileImage();
    }, [adminPanelBackendPath, ownerId, employeeId, isManager, token]);

    return (
        <>
            <nav className={`hori-navbar ${isRtl ? 'rtl-horinav' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
                {(showBranchDropdown || showFiscalYearDropdown || showBusinessDropdown) && (
                    <div className="left-side">
                        <div className="navbar-dropdown-group">
                            {showBusinessDropdown && (
                                <div className="branch-dropdown-container">
                                    <Dropdown
                                        options={businesses}
                                        selectedValue={selectedBusiness}
                                        onValueChange={setSelectedBusiness}
                                        labelKey="businessname"
                                        valueKey="businessid"
                                        placeholder={translations.selectbusiness}
                                        wrapperClassName="navbar-dropdown-wrapper"
                                    />
                                </div>
                            )}
                            {showBranchDropdown && (
                                <div className="branch-dropdown-container">
                                    <Dropdown
                                        options={branches}
                                        selectedValue={selectedBranch}
                                        onValueChange={setSelectedBranch}
                                        labelKey="combinedName"
                                        valueKey="branchid"
                                        placeholder={translations.branchselect}
                                        wrapperClassName="navbar-dropdown-wrapper"
                                    />
                                </div>
                            )}
                            {showFiscalYearDropdown && (
                                <div className="fiscal-year-dropdown-container">
                                    <Dropdown
                                        options={fiscalYears}
                                        selectedValue={selectedFiscalYear}
                                        onValueChange={setSelectedFiscalYear}
                                        labelKey="fiscalyear"
                                        valueKey="fiscalyearid"
                                        placeholder={translations.selectfiscalyear}
                                        showSearch={false}
                                        wrapperClassName="navbar-dropdown-wrapper"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                )}
                <div className="right-side">
                    {hasAiAccess && canView('aiCopilot') && (
                        <button
                            type="button"
                            className="hori-ai-copilot-btn"
                            onClick={() => {
                                setDropdownVisible(false);
                                setLanguageDropdownVisible(false);
                                setQuickMenuVisible(false);
                                setNotificationVisible(false);
                                window.dispatchEvent(new CustomEvent('savoryops:open-ai-copilot', { detail: { prompt: '' } }));
                            }}
                            title={translations.aicopilot}
                            aria-label={translations.aicopilot}
                        >
                            <AutoAwesomeIcon fontSize="small" aria-hidden />
                            <span className="ai-btn-label">{translations.aicopilotshort}</span>
                        </button>
                    )}
                    {!isManager && (
                        <button
                            type="button"
                            className={`hori-navbar__help-btn${isOwnerNavLinkActive('/System/HelpCenter', currentPath) ? ' is-active' : ''}`}
                            onClick={() => {
                                setDropdownVisible(false);
                                setLanguageDropdownVisible(false);
                                setQuickMenuVisible(false);
                                setNotificationVisible(false);
                                navigate('/System/HelpCenter');
                            }}
                            title={translations.HelpCenter}
                            aria-label={translations.HelpCenter}
                        >
                            <SupportAgentIcon aria-hidden />
                        </button>
                    )}
                    <div
                        className={`quick-menu-section${isQuickMenuVisible ? ' is-open' : ''}`}
                        onClick={toggleQuickMenu}
                    >
                        <button
                            type="button"
                            className="quick-menu-btn"
                            aria-label={translations.quick}
                            aria-expanded={isQuickMenuVisible}
                        >
                            <BoltIcon className="quick-menu-icon" />
                        </button>
                    </div>
                    <div
                        className={`notification-section${isNotificationVisible ? ' is-open' : ''}`}
                        onClick={toggleNotification}
                    >
                        <button
                            type="button"
                            className="notification-btn"
                            title={translations.notifications}
                            aria-label={translations.notifications}
                            aria-expanded={isNotificationVisible}
                        >
                            <NotificationsNoneIcon className="notification-icon" />
                            {unreadCount > 0 && (
                                <span className="notification-badge-dot">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}
                        </button>
                    </div>
                    <button
                        type="button"
                        className="hori-navbar__fullscreen-btn"
                        onClick={handleFullscreenToggle}
                        title={isFullscreen ? translations.exitfullscreen : translations.fullscreen}
                        aria-label={isFullscreen ? translations.exitfullscreen : translations.fullscreen}
                    >
                        {isFullscreen ? (
                            <FullscreenExitIcon aria-hidden />
                        ) : (
                            <FullscreenIcon aria-hidden />
                        )}
                    </button>
                    <div className="language-dropdown" onClick={toggleLanguageDropdown}>
                        <button type="button">
                            <Flag
                                code={languages.find((lang) => lang.name === selectedLanguage)?.code}
                                alt={selectedLanguage}
                            />
                            <span className="language-dropdown__name">
                                {languages.find((lang) => lang.name === selectedLanguage)?.short || selectedLanguage.substring(0, 3)}
                            </span>
                        </button>
                        {isLanguageDropdownVisible && (
                            <div className="language-dropdown-menu">
                                <ul>
                                    {languages.map((language, index) => (
                                        <li
                                            key={index}
                                            className={language.name === selectedLanguage ? 'selected' : ''}
                                            onClick={() => handleLanguageSelect(language)}
                                        >
                                            <Flag code={language.code} alt={language.name} />
                                            <span className="language-dropdown__name">{language.name}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                    <div className="profile-section" onClick={toggleDropdown}>
                        <img
                            src={ownerProfileImage}
                            alt={translations.Profile}
                            className="profile-photo"
                            loading="eager"
                            decoding="async"
                        />
                    </div>
                </div>
                {isQuickMenuVisible && (
                    <div className="dropdown-menu quick-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                        <ul className="quick-menu-grid">
                            {quickLinks.map(({ to, label, Icon }) => (
                                <li key={to}>
                                    <NavLink
                                        to={to}
                                        className={({ isActive }) => (isActive ? 'active' : '')}
                                        onClick={handleQuickLinkSelect}
                                        aria-label={label}
                                    >
                                        <span className="quick-menu-icon-wrap">
                                            <Icon className="quick-menu-item-icon" />
                                        </span>
                                        <span className="quick-menu-label">{label}</span>
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                {isNotificationVisible && (
                    <div className="dropdown-menu notification-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                        <div className="notification-header">
                            <span className="notification-title">{translations.notifications}</span>
                            {unreadCount > 0 && (
                                <div className="notification-header-right">
                                    <span className="notification-badge">
                                        {`${unreadCount} ${translations.new}`}
                                    </span>
                                </div>
                            )}
                        </div>
                        <div className="notification-body">
                            {notifications.length === 0 ? (
                                <div className="empty-notification-state">
                                    <NotificationsNoneIcon className="empty-notification-icon" />
                                    <p className="empty-notification-text">{translations.nonotifications}</p>
                                    <p className="empty-notification-subtext">{translations.allcaughtup}</p>
                                </div>
                            ) : (
                                <div className="notification-list">
                                    {notifications.map((item) => (
                                        <div
                                            key={item._id}
                                            className={`notification-item ${!item.isRead ? 'unread' : 'read'}`}
                                            onClick={() => handleNotificationClick(item)}
                                        >
                                            <div className="notification-item-icon-wrap">
                                                <NotificationsNoneIcon className="notification-item-icon" />
                                            </div>
                                            <div className="notification-item-content">
                                                <div className="notification-item-title-row">
                                                    <span className="notification-item-title">{item.title}</span>
                                                    {!item.isRead && <span className="notification-unread-dot" />}
                                                </div>
                                                <p className="notification-item-body">{item.body}</p>
                                                <span className="notification-item-time">{item.createdAtFormatted || item.createdAt}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        {notifications.length > 0 && (
                            <div className="notification-footer">
                                <NavLink
                                    to="/System/Notification"
                                    className="view-all-notifications-btn"
                                    onClick={() => setNotificationVisible(false)}
                                >
                                    {translations.viewallnotifications}
                                </NavLink>
                            </div>
                        )}
                    </div>
                )}
                {isDropdownVisible && (
                    <div className="dropdown-menu profile-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                        <ul className="nav-links admintab admintab--hori-dropdown">
                            <li>
                                <NavLink
                                    to={homeNavlink}
                                    className={({ isActive }) => (isActive ? 'active' : '')}
                                    onClick={handleDropdownSelect}
                                >
                                    <HomeIcon />
                                    {translations.Home}
                                </NavLink>
                            </li>
                            <li>
                                <NavLink
                                    to="/System/Profile"
                                    className={({ isActive }) => (isActive ? 'active' : '')}
                                    onClick={handleDropdownSelect}
                                >
                                    <PersonIcon />
                                    {translations.Profile}
                                </NavLink>
                            </li>
                            {!isManager && (
                                <>
                                    <li>
                                        <NavLink
                                            to="/System/Subscription"
                                            className={() => (isOwnerNavLinkActive('/System/Subscription', currentPath) ? 'active' : '')}
                                            onClick={handleDropdownSelect}
                                        >
                                            <ReceiptLongIcon />
                                            {translations.Subscription}
                                        </NavLink>
                                    </li>
                                    <li>
                                        <NavLink
                                            to="/System/Referral"
                                            className={({ isActive }) => (isActive ? 'active' : '')}
                                            onClick={handleDropdownSelect}
                                        >
                                            <GroupAddIcon />
                                            {translations.Referral}
                                        </NavLink>
                                    </li>
                                </>
                            )}
                            <li>
                                <NavLink
                                    to="/System/ChangePassword"
                                    className={({ isActive }) => (isActive ? 'active' : '')}
                                    onClick={handleDropdownSelect}
                                >
                                    <LockResetIcon />
                                    {translations.ChangePassword}
                                </NavLink>
                            </li>
                            <li>
                                <NavLink
                                    to="/System/LoginActivity"
                                    className={({ isActive }) => (isActive ? 'active' : '')}
                                    onClick={handleDropdownSelect}
                                >
                                    <HistoryIcon />
                                    {translations.LoginActivity}
                                </NavLink>
                            </li>
                            <li className="hori-dropdown-divider" aria-hidden="true">
                                <hr />
                            </li>
                            <li>
                                <NavLink
                                    to="/Logout"
                                    className={({ isActive }) => (isActive ? 'active' : '')}
                                    onClick={handleDropdownSelect}
                                >
                                    <LogoutIcon />
                                    {translations.Logout}
                                </NavLink>
                            </li>
                        </ul>
                    </div>
                )}
            </nav>
        </>
    );
};

export default HoriNavbar;