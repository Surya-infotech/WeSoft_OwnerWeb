import ViewCarouselIcon from '@mui/icons-material/ViewCarousel';
import AddBusinessIcon from '@mui/icons-material/AddBusiness';
import BadgeIcon from '@mui/icons-material/Badge';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ViewTimelineIcon from '@mui/icons-material/ViewTimeline';
import PeopleIcon from '@mui/icons-material/People';
import DashboardCustomizeIcon from '@mui/icons-material/DashboardCustomize';
import CategoryIcon from '@mui/icons-material/Category';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import DeckIcon from '@mui/icons-material/Deck';
import FastfoodIcon from '@mui/icons-material/Fastfood';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import LeaderboardIcon from '@mui/icons-material/Leaderboard';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import LibraryAddIcon from '@mui/icons-material/LibraryAdd';
import MenuIcon from '@mui/icons-material/Menu';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import RoomServiceIcon from '@mui/icons-material/RoomService';
import SettingsIcon from '@mui/icons-material/Settings';
import StorefrontIcon from '@mui/icons-material/Storefront';
import TableBarIcon from '@mui/icons-material/TableBar';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import LunchDiningIcon from '@mui/icons-material/LunchDining';
import HomeIcon from '@mui/icons-material/Home';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import InventoryIcon from '@mui/icons-material/Inventory';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import ScaleIcon from '@mui/icons-material/Scale';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import SyncAltIcon from '@mui/icons-material/SyncAlt';
import TuneIcon from '@mui/icons-material/Tune';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import ApartmentIcon from '@mui/icons-material/Apartment';
import BuildIcon from '@mui/icons-material/Build';
import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import StarsIcon from '@mui/icons-material/Stars';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import CampaignIcon from '@mui/icons-material/Campaign';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import "../../Scss/Pages/Partials/ownernavbar.scss";
import { useLanguage } from '../../Context/useLanguage';
import { isOwnerNavLinkActive } from '../../utils/navActiveMatchers';
import useSubscriptionModules, { PremiumBadge } from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';

const OwnerNavbar = () => {
    const { translations, isRtl } = useLanguage();
    const { hasFinanceAccess, hasTableReservationAccess, hasInventoryAccess, hasHrmsAccess, hasAssetAccess, hasCouponAccess, hasMembershipAccess, hasRewardsAccess, hasGiftCardsAccess, hasCashbackAccess, hasAiAccess } = useSubscriptionModules();
    const { canView, isManager } = usePermissions();
    const { pathname } = useLocation();
    const navLinkClass = (to) => () => (isOwnerNavLinkActive(to, pathname) ? 'active' : '');
    const [isCollapsed, setIsCollapsed] = useState(false);
    const logoUrl = "/logo.png";
    const toggleNavbar = () => setIsCollapsed(prevState => !prevState);

    // Permissions visibility checks
    const showDashboard = true;
    const showPos = true;
    const showKot = true;
    const showOrder = canView('order');
    const showTableReservation = canView('tableReservation');
    const showTableOrders = canView('tableOrders');
    const showMainCategory = showDashboard || showPos || showKot || showOrder || showTableReservation || showTableOrders;

    const showBusiness = !isManager;
    const showBranches = canView('branch');
    const showEmployee = canView('employee');
    const showTimesheets = canView('timesheets');
    const showShiftRoster = canView('shiftRoster');
    const showPayroll = canView('payroll');
    const showCustomer = canView('customer');

    const showBanners = canView('banner');
    const showCoupons = canView('coupon');
    const showMembership = canView('membership');
    const showRewards = canView('rewards');
    const showGiftCards = canView('giftCards');
    const showCashback = canView('cashback');
    const showManagementCategory = showBusiness || showBranches || showCustomer;
    const showHrmsCategory = showEmployee || showTimesheets || showShiftRoster || showPayroll;
    const showMarketingCategory = !isManager || showBanners || showCoupons || showMembership || showRewards || showGiftCards || showCashback;

    const showItem = canView('item');
    const showDealsBundles = canView('dealsBundles');
    const showMenus = canView('menu');
    const showItemCategory = canView('itemCategory');
    const showAddOns = canView('addOns');
    const showMenuCategory = showItem || showDealsBundles || showMenus || showItemCategory || showAddOns;

    const showAreas = canView('area');
    const showTables = canView('table');
    const showManageTablesCategory = showAreas || showTables;

    const showRevenueReport = canView('revenueReports');
    const showBranchWiseReport = canView('branchWiseReport');
    const showDateWiseReport = canView('dateWiseReport');
    const showItemWiseReport = canView('itemWiseReport');
    const showCategoryWiseReport = canView('categoryWiseReport');
    const showTaxWiseReport = canView('taxWiseReport');
    const showPaymentModeReport = canView('paymentModeReport');
    const showOrderTypeWiseReport = canView('orderTypeWiseReport');
    const showHourlyReport = canView('hourlyReport');
    const showReview = canView('review');
    const showDayCloseReport = canView('dayCloseReport');
    const showAdditionalChargesReport = canView('additionalChargesReport');
    const showTableUtilizationReport = canView('tableUtilizationReport');
    const showMenuEngineeringReport = canView('menuEngineeringReport');
    const showCustomerFrequencyReport = canView('customerFrequencyReport');
    const showWastageReport = canView('wastageReport');
    const showInventoryReports = canView('inventoryReports');
    const showProfitAndLossReport = canView('profitAndLossReport');
    const showStaffPerformanceReport = canView('staffPerformanceReport');
    const showKitchenSpeedReport = canView('kitchenSpeedReport');
    const showOrderCancellationReport = canView('orderCancellationReport');
    const showCouponUsageReport = canView('couponUsageReport') || canView('coupon');
    const showMembershipReport = canView('membershipReport') || canView('membership');
    const showLoyaltyReport = canView('loyaltyReport');
    const showGiftCardLiabilityReport = canView('giftCardLiabilityReport') || canView('giftCardCashbackReport');
    const showCashbackWalletReport = canView('cashbackWalletReport') || canView('giftCardCashbackReport');
    const showDriverPerformanceReport = canView('driverPerformanceReport');
    const showReservationAnalyticsReport = canView('reservationAnalyticsReport');
    const showExpenseAndIncomeReport = canView('expenseAndIncomeReport');
    const showStockBalanceReport = canView('stockBalanceReport');
    const showStockLedgerReport = canView('stockLedgerReport');
    const showLowStockReport = canView('lowStockReport');
    const showFoodCostVarianceReport = canView('foodCostVarianceReport');
    const showAPAgingReport = canView('apAgingReport');
    const showSupplierSpendReport = canView('supplierSpendReport');
    const showFinanceReport = canView('financeReport');
    const showAssetValuationReport = canView('assetValuationReport');
    const showAssetMaintenanceReport = canView('assetMaintenanceReport');
    const showAssetTransferReport = canView('assetTransferReport');
    const showReportCategory = showRevenueReport || showBranchWiseReport || showDateWiseReport || showItemWiseReport || showCategoryWiseReport || showTaxWiseReport || showPaymentModeReport || showOrderTypeWiseReport || showHourlyReport || showReview || showDayCloseReport || showAdditionalChargesReport || showTableUtilizationReport || showMenuEngineeringReport || showCustomerFrequencyReport || showWastageReport || showInventoryReports || showProfitAndLossReport || showStaffPerformanceReport || showKitchenSpeedReport || showOrderCancellationReport || showCouponUsageReport || showMembershipReport || showLoyaltyReport || showGiftCardLiabilityReport || showCashbackWalletReport || showDriverPerformanceReport || showReservationAnalyticsReport || showExpenseAndIncomeReport || showStockBalanceReport || showStockLedgerReport || showLowStockReport || showFoodCostVarianceReport || showAPAgingReport || showSupplierSpendReport || showFinanceReport || showAssetValuationReport || showAssetMaintenanceReport || showAssetTransferReport;

    const showInventoryDashboard = canView('inventoryDashboard');
    const showInventoryIngredients = canView('inventoryIngredients');
    const showInventoryRecipes = canView('inventoryRecipes');
    const showInventoryPurchases = canView('inventoryPurchases');
    const showInventoryTransfers = canView('inventoryTransfers');
    const showInventoryAdjustments = canView('inventoryAdjustments');
    const showInventoryStockCount = canView('inventoryStockCount') || canView('inventory_stock_count');
    const showInventorySuppliers = canView('inventorySuppliers');
    const showInventoryUnits = canView('inventoryUnits');
    const showInventoryCategories = canView('inventoryCategories');
    const showInventoryCategory = showInventoryDashboard || showInventoryIngredients || showInventoryRecipes || showInventoryPurchases || showInventoryTransfers || showInventoryAdjustments || showInventoryStockCount || showInventorySuppliers || showInventoryUnits || showInventoryCategories;

    const showFinanceIncomeExpenses = canView('financeIncomeExpenses');
    const showFinanceCategories = canView('financeCategories');
    const showFinanceCategory = showFinanceIncomeExpenses || showFinanceCategories || showPaymentModeReport;

    const showAssets = canView('asset');
    const showAssetMaintenance = canView('assetMaintenance');
    const showAssetCategories = canView('assetCategories');
    const showAssetTransfers = canView('assetTransfers');
    const showAssetCategory = showAssets || showAssetMaintenance || showAssetCategories || showAssetTransfers;

    const TOP_UTILITY_PREFIXES = [
        '/System/Profile',
        '/System/ChangePassword',
        '/System/LoginActivity',
        '/System/Subscription',
        '/System/PlanList',
        '/System/PurchasePlan',
        '/System/SubscriptionDetail',
        '/System/Referral',
        '/System/Notification',
        '/System/HelpCenter',
        '/System/AddHelpCenter',
        '/System/HelpCenterDetail',
    ];

    const MARKETING_PREFIXES = [
        '/Marketing',
    ];

    const getCategoryForPath = (path) => {
        if (path.startsWith('/Home')) {
            return 'main';
        }
        if (path.startsWith('/Management')) {
            return 'management';
        }
        if (path.startsWith('/HRMS')) {
            return 'hrms';
        }
        if (path.startsWith('/Menu/')) {
            return 'menu';
        }
        if (path.startsWith('/ManageTables/')) {
            return 'manageTables';
        }
        if (path.startsWith('/Inventory')) {
            return 'inventory';
        }
        if (path.startsWith('/Finance')) {
            return 'finance';
        }
        if (path.startsWith('/Asset')) {
            return 'asset';
        }
        if (path.startsWith('/Report')) {
            return 'report';
        }
        if (TOP_UTILITY_PREFIXES.some((prefix) => path.startsWith(prefix))) {
            return null;
        }
        if (MARKETING_PREFIXES.some((prefix) => path.startsWith(prefix))) {
            return 'marketing';
        }
        if (path.startsWith('/System/')) {
            return 'system';
        }
        return null;
    };

    const activeCategory = getCategoryForPath(pathname);

    const [expandedCategories, setExpandedCategories] = useState({
        main: activeCategory === 'main',
        management: activeCategory === 'management',
        hrms: activeCategory === 'hrms',
        menu: activeCategory === 'menu',
        manageTables: activeCategory === 'manageTables',
        inventory: activeCategory === 'inventory',
        finance: activeCategory === 'finance',
        asset: activeCategory === 'asset',
        marketing: activeCategory === 'marketing',
        report: false,
        system: activeCategory === 'system',
    });

    useEffect(() => {
        const nextCategory = getCategoryForPath(pathname);
        setExpandedCategories({
            main: nextCategory === 'main',
            management: nextCategory === 'management',
            hrms: nextCategory === 'hrms',
            menu: nextCategory === 'menu',
            manageTables: nextCategory === 'manageTables',
            inventory: nextCategory === 'inventory',
            finance: nextCategory === 'finance',
            asset: nextCategory === 'asset',
            marketing: nextCategory === 'marketing',
            report: false,
            system: nextCategory === 'system',
        });
    }, [pathname]);

    const toggleCategory = (categoryKey) => {
        if (isCollapsed) {
            setIsCollapsed(false);
            setExpandedCategories({
                main: categoryKey === 'main',
                management: categoryKey === 'management',
                hrms: categoryKey === 'hrms',
                menu: categoryKey === 'menu',
                manageTables: categoryKey === 'manageTables',
                inventory: categoryKey === 'inventory',
                finance: categoryKey === 'finance',
                asset: categoryKey === 'asset',
                marketing: categoryKey === 'marketing',
                report: categoryKey === 'report',
                system: categoryKey === 'system',
            });
        } else {
            setExpandedCategories(prev => {
                const nextState = !prev[categoryKey];
                return {
                    main: categoryKey === 'main' ? nextState : false,
                    management: categoryKey === 'management' ? nextState : false,
                    hrms: categoryKey === 'hrms' ? nextState : false,
                    menu: categoryKey === 'menu' ? nextState : false,
                    manageTables: categoryKey === 'manageTables' ? nextState : false,
                    inventory: categoryKey === 'inventory' ? nextState : false,
                    finance: categoryKey === 'finance' ? nextState : false,
                    asset: categoryKey === 'asset' ? nextState : false,
                    marketing: categoryKey === 'marketing' ? nextState : false,
                    report: categoryKey === 'report' ? nextState : false,
                    system: categoryKey === 'system' ? nextState : false,
                };
            });
        }
    };


    useEffect(() => {
        const left80 = 'body-move-left-80';
        const left150 = 'body-move-left-150';
        const right80 = 'body-move-right-80';
        const right150 = 'body-move-right-150';

        if (isRtl) {
            document.body.classList.remove(left80, left150);
            if (isCollapsed) {
                document.body.classList.add(right80);
                document.body.classList.remove(right150);
            } else {
                document.body.classList.add(right150);
                document.body.classList.remove(right80);
            }
        } else {
            document.body.classList.remove(right80, right150);
            if (isCollapsed) {
                document.body.classList.add(left80);
                document.body.classList.remove(left150);
            } else {
                document.body.classList.add(left150);
                document.body.classList.remove(left80);
            }
        }
        return () => {
            document.body.classList.remove(left80, left150, right80, right150);
        };
    }, [isCollapsed, isRtl]);

    const NavTooltip = ({ title, children }) => {
        if (!isCollapsed) return children;
        return (
            <Tooltip title={title} placement={isRtl ? "left" : "right"} arrow disableFocusListener disableTouchListener>
                {children}
            </Tooltip>
        );
    };

    const CategoryChevron = ({ isExpanded }) => {
        if (isExpanded) return <ExpandMoreIcon />;
        return isRtl ? <ChevronLeftIcon /> : <ChevronRightIcon />;
    };

    return (<>
        <nav className={`navbar ${isCollapsed ? 'collapsed' : ''} ${isRtl ? 'rtl-navbar' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
            <div className="logo">
                <Link to="/Home/Dashboard" className='logoimage'>
                    <img src={logoUrl} alt="Logo" className="logo-img" loading="eager" decoding="async" />
                </Link>
                <div className={`arrowdiv ${isCollapsed ? 'collapsed' : ''}`}>
                    {isRtl ? (
                        isCollapsed ? (
                            <KeyboardArrowLeftIcon className="arrow-icon" onClick={toggleNavbar} />
                        ) : (
                            <KeyboardArrowRightIcon className="arrow-icon" onClick={toggleNavbar} />
                        )
                    ) : (
                        isCollapsed ? (
                            <KeyboardArrowRightIcon className="arrow-icon" onClick={toggleNavbar} />
                        ) : (
                            <KeyboardArrowLeftIcon className="arrow-icon" onClick={toggleNavbar} />
                        )
                    )}
                </div>
            </div>
            <ul className="nav-links admintab">
                {/* Category 1: Main */}
                {showMainCategory && (
                    <>
                        <NavTooltip title={translations.Main}>
                            <div className={`category-trigger ${pathname.startsWith('/Home') ? 'active-category' : ''}`} onClick={() => toggleCategory('main')}>
                                <div className="category-trigger-left">
                                    <HomeIcon className="category-icon" />
                                    {!isCollapsed && <span className="category-title">{translations.Main}</span>}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.main} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.main && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showDashboard && (
                                    <li>
                                        <NavLink to="/Home/Dashboard" className={navLinkClass('/Home/Dashboard')}>
                                            <NavTooltip title={translations.Dashboard}>
                                                <LeaderboardIcon />
                                            </NavTooltip>
                                            {translations.Dashboard}
                                        </NavLink>
                                    </li>
                                )}
                                {showPos && (
                                    <li>
                                        <NavLink to="/Home/POS" className={navLinkClass('/Home/POS')}>
                                            <NavTooltip title={translations.POS}>
                                                <PointOfSaleIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.POS}</span>
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showKot && (
                                    <li>
                                        <NavLink to="/Home/KOT" className={navLinkClass('/Home/KOT')}>
                                            <NavTooltip title={translations.KOT}>
                                                <RestaurantIcon />
                                            </NavTooltip>
                                            {translations.KOT}
                                        </NavLink>
                                    </li>
                                )}
                                {showOrder && (
                                    <li>
                                        <NavLink to="/Home/Order" className={navLinkClass('/Home/Order')}>
                                            <NavTooltip title={translations.Order}>
                                                <RoomServiceIcon />
                                            </NavTooltip>
                                            {translations.Order}
                                        </NavLink>
                                    </li>
                                )}
                                {showTableReservation && (
                                    <li>
                                        <NavLink to="/Home/TableReservation" className={navLinkClass('/Home/TableReservation')}>
                                            <NavTooltip title={!hasTableReservationAccess ? `${translations.tablereservation} (${translations.premiumfeature})` : translations.tablereservation}>
                                                <TableRestaurantIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.tablereservation}</span>
                                                {!hasTableReservationAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showTableOrders && (
                                    <li>
                                        <NavLink to="/Home/TableOrders" className={navLinkClass('/Home/TableOrders')}>
                                            <NavTooltip title={translations.tableorders}>
                                                <ReceiptLongIcon />
                                            </NavTooltip>
                                            {translations.tableorders}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category 2: Management */}
                {showManagementCategory && (
                    <>
                        <NavTooltip title={translations.Management}>
                            <div className={`category-trigger ${pathname.startsWith('/Management') ? 'active-category' : ''}`} onClick={() => toggleCategory('management')}>
                                <div className="category-trigger-left">
                                    <StorefrontIcon className="category-icon" />
                                    {!isCollapsed && <span className="category-title">{translations.Management}</span>}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.management} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.management && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showBusiness && (
                                    <li>
                                        <NavLink to="/Management/Business" className={navLinkClass('/Management/Business')}>
                                            <NavTooltip title={translations.Business}>
                                                <StorefrontIcon />
                                            </NavTooltip>
                                            {translations.Business}
                                        </NavLink>
                                    </li>
                                )}
                                {showBranches && (
                                    <li>
                                        <NavLink to="/Management/Branches" className={navLinkClass('/Management/Branches')}>
                                            <NavTooltip title={translations.Branches}>
                                                <AddBusinessIcon />
                                            </NavTooltip>
                                            {translations.Branches}
                                        </NavLink>
                                    </li>
                                )}
                                {showCustomer && (
                                    <li>
                                        <NavLink to="/Management/Customer" className={navLinkClass('/Management/Customer')}>
                                            <NavTooltip title={translations.Customer}>
                                                <PeopleIcon />
                                            </NavTooltip>
                                            {translations.Customer}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category 3: HRMS */}
                {showHrmsCategory && (
                    <>
                        <NavTooltip title={translations.hrms}>
                            <div className={`category-trigger ${pathname.startsWith('/HRMS') ? 'active-category' : ''}`} onClick={() => toggleCategory('hrms')}>
                                <div className="category-trigger-left">
                                    <BadgeIcon className="category-icon" />
                                    {!isCollapsed && <span className="category-title">{translations.hrms}</span>}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.hrms} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.hrms && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showEmployee && (
                                    <li>
                                        <NavLink to="/HRMS/Employee" className={navLinkClass('/HRMS/Employee')}>
                                            <NavTooltip title={!hasHrmsAccess ? `${translations.Employee} (${translations.premiumfeature})` : translations.Employee}>
                                                <BadgeIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.Employee}</span>
                                                {!hasHrmsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showTimesheets && (
                                    <li>
                                        <NavLink to="/HRMS/Attendance" className={navLinkClass('/HRMS/Attendance')}>
                                            <NavTooltip title={!hasHrmsAccess ? `${translations.attendancetimesheets} (${translations.premiumfeature})` : translations.attendancetimesheets}>
                                                <AccessTimeIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.attendancetimesheets}</span>
                                                {!hasHrmsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showShiftRoster && (
                                    <li>
                                        <NavLink to="/HRMS/Shifts" className={navLinkClass('/HRMS/Shifts')}>
                                            <NavTooltip title={!hasHrmsAccess ? `${translations.shiftscheduling} (${translations.premiumfeature})` : translations.shiftscheduling}>
                                                <CalendarMonthIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.shiftscheduling}</span>
                                                {!hasHrmsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showShiftRoster && (
                                    <li>
                                        <NavLink to="/HRMS/ShiftTemplates" className={navLinkClass('/HRMS/ShiftTemplates')}>
                                            <NavTooltip title={!hasHrmsAccess ? `${translations.shifttemplates} (${translations.premiumfeature})` : translations.shifttemplates}>
                                                <ViewTimelineIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.shifttemplates}</span>
                                                {!hasHrmsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showPayroll && (
                                    <li>
                                        <NavLink to="/HRMS/Payroll" className={navLinkClass('/HRMS/Payroll')}>
                                            <NavTooltip title={!hasHrmsAccess ? `${translations.payroll} (${translations.premiumfeature})` : translations.payroll}>
                                                <AccountBalanceWalletIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.payroll}</span>
                                                {!hasHrmsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category 4: Menu */}
                {showMenuCategory && (
                    <>
                        <NavTooltip title={translations.Menu}>
                            <div className={`category-trigger ${pathname.startsWith('/Menu') ? 'active-category' : ''}`} onClick={() => toggleCategory('menu')}>
                                <div className="category-trigger-left">
                                    <RestaurantMenuIcon className="category-icon" />
                                    {!isCollapsed && <span className="category-title">{translations.Menu}</span>}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.menu} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.menu && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showItem && (
                                    <li>
                                        <NavLink to="/Menu/Item" className={navLinkClass('/Menu/Item')}>
                                            <NavTooltip title={translations.Item}>
                                                <LunchDiningIcon />
                                            </NavTooltip>
                                            {translations.Item}
                                        </NavLink>
                                    </li>
                                )}
                                {showDealsBundles && (
                                    <li>
                                        <NavLink to="/Menu/DealsBundles" className={navLinkClass('/Menu/DealsBundles')}>
                                            <NavTooltip title={translations.DealsandBundles}>
                                                <FastfoodIcon />
                                            </NavTooltip>
                                            {translations.DealsandBundles}
                                        </NavLink>
                                    </li>
                                )}
                                {showMenus && (
                                    <li>
                                        <NavLink to="/Menu/Menus" className={navLinkClass('/Menu/Menus')}>
                                            <NavTooltip title={translations.Menu}>
                                                <MenuIcon />
                                            </NavTooltip>
                                            {translations.Menu}
                                        </NavLink>
                                    </li>
                                )}
                                {showItemCategory && (
                                    <li>
                                        <NavLink to="/Menu/ItemCategory" className={navLinkClass('/Menu/ItemCategory')}>
                                            <NavTooltip title={translations.ItemCategory}>
                                                <DashboardCustomizeIcon />
                                            </NavTooltip>
                                            {translations.ItemCategory}
                                        </NavLink>
                                    </li>
                                )}
                                {showAddOns && (
                                    <li>
                                        <NavLink to="/Menu/AddOns" className={navLinkClass('/Menu/AddOns')}>
                                            <NavTooltip title={translations.AddOns}>
                                                <LibraryAddIcon />
                                            </NavTooltip>
                                            {translations.AddOns}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category 4: Manage Tables */}
                {showManageTablesCategory && (
                    <>
                        <NavTooltip title={translations.managetables}>
                            <div className={`category-trigger ${pathname.startsWith('/ManageTables') ? 'active-category' : ''}`} onClick={() => toggleCategory('manageTables')}>
                                <div className="category-trigger-left">
                                    <TableBarIcon className="category-icon" />
                                    {!isCollapsed && <span className="category-title">{translations.managetables}</span>}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.manageTables} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.manageTables && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showAreas && (
                                    <li>
                                        <NavLink to="/ManageTables/Areas" className={navLinkClass('/ManageTables/Areas')}>
                                            <NavTooltip title={translations.areas}>
                                                <DeckIcon />
                                            </NavTooltip>
                                            {translations.areas}
                                        </NavLink>
                                    </li>
                                )}
                                {showTables && (
                                    <li>
                                        <NavLink to="/ManageTables/Tables" className={navLinkClass('/ManageTables/Tables')}>
                                            <NavTooltip title={translations.tables}>
                                                <TableBarIcon />
                                            </NavTooltip>
                                            {translations.tables}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category: Inventory */}
                {showInventoryCategory && (
                    <>
                        <NavTooltip title={translations.inventory}>
                            <div className={`category-trigger ${pathname.startsWith('/Inventory') ? 'active-category' : ''}`} onClick={() => toggleCategory('inventory')}>
                                <div className="category-trigger-left">
                                    <WarehouseIcon className="category-icon" />
                                    {!isCollapsed && (
                                        <span className="category-title category-title-flex">
                                            {translations.inventory}
                                            {!hasInventoryAccess && (
                                                <PremiumBadge title={translations.premiumfeature} />
                                            )}
                                        </span>
                                    )}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.inventory} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.inventory && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showInventoryDashboard && (
                                    <li>
                                        <NavLink to="/Inventory/Dashboard" className={navLinkClass('/Inventory/Dashboard')}>
                                            <NavTooltip title={translations.inventorydashboard}>
                                                <InventoryIcon />
                                            </NavTooltip>
                                            {translations.inventorydashboard}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryIngredients && (
                                    <li>
                                        <NavLink to="/Inventory/Ingredients" className={navLinkClass('/Inventory/Ingredients')}>
                                            <NavTooltip title={translations.inventoryitems}>
                                                <WarehouseIcon />
                                            </NavTooltip>
                                            {translations.inventoryitems}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryRecipes && (
                                    <li>
                                        <NavLink to="/Inventory/Recipes" className={navLinkClass('/Inventory/Recipes')}>
                                            <NavTooltip title={translations.recipesbom}>
                                                <MenuBookIcon />
                                            </NavTooltip>
                                            {translations.recipesbom}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryPurchases && (
                                    <li>
                                        <NavLink to="/Inventory/Purchases" className={navLinkClass('/Inventory/Purchases')}>
                                            <NavTooltip title={translations.purchasesinward}>
                                                <ReceiptLongIcon />
                                            </NavTooltip>
                                            {translations.purchasesinward}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryTransfers && (
                                    <li>
                                        <NavLink to="/Inventory/Transfers" className={navLinkClass('/Inventory/Transfers')}>
                                            <NavTooltip title={translations.stocktransfers}>
                                                <SyncAltIcon />
                                            </NavTooltip>
                                            {translations.stocktransfers}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryAdjustments && (
                                    <li>
                                        <NavLink to="/Inventory/Adjustments" className={navLinkClass('/Inventory/Adjustments')}>
                                            <NavTooltip title={translations.stockadjustments}>
                                                <TuneIcon />
                                            </NavTooltip>
                                            {translations.stockadjustments}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryStockCount && (
                                    <li>
                                        <NavLink to="/Inventory/StockCounts" className={navLinkClass('/Inventory/StockCounts')}>
                                            <NavTooltip title={translations.stockcounts}>
                                                <QrCodeScannerIcon />
                                            </NavTooltip>
                                            {translations.stockcounts}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventorySuppliers && (
                                    <li>
                                        <NavLink to="/Inventory/Suppliers" className={navLinkClass('/Inventory/Suppliers')}>
                                            <NavTooltip title={translations.suppliers}>
                                                <LocalShippingIcon />
                                            </NavTooltip>
                                            {translations.suppliers}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryUnits && (
                                    <li>
                                        <NavLink to="/Inventory/Units" className={navLinkClass('/Inventory/Units')}>
                                            <NavTooltip title={translations.unitsmeasurement}>
                                                <ScaleIcon />
                                            </NavTooltip>
                                            {translations.units}
                                        </NavLink>
                                    </li>
                                )}
                                {showInventoryCategories && (
                                    <li>
                                        <NavLink to="/Inventory/Categories" className={navLinkClass('/Inventory/Categories')}>
                                            <NavTooltip title={translations.categories}>
                                                <CategoryIcon />
                                            </NavTooltip>
                                            {translations.categories}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category: Finance */}
                {showFinanceCategory && (
                    <>
                        <NavTooltip title={translations.finance}>
                            <div className={`category-trigger ${pathname.startsWith('/Finance') ? 'active-category' : ''}`} onClick={() => toggleCategory('finance')}>
                                <div className="category-trigger-left">
                                    <AccountBalanceWalletIcon className="category-icon" />
                                    {!isCollapsed && (
                                        <span className="category-title category-title-flex">
                                            {translations.finance}
                                            {!hasFinanceAccess && (
                                                <PremiumBadge title={translations.premiumfeature} />
                                            )}
                                        </span>
                                    )}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.finance} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.finance && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showFinanceIncomeExpenses && (
                                    <li>
                                        <NavLink to="/Finance/IncomeExpenses" className={navLinkClass('/Finance/IncomeExpenses')}>
                                            <NavTooltip title={translations.incomeandexpenses}>
                                                <TrendingUpIcon />
                                            </NavTooltip>
                                            {translations.incomeandexpenses}
                                        </NavLink>
                                    </li>
                                )}
                                {showFinanceCategories && (
                                    <li>
                                        <NavLink to="/Finance/Categories" className={navLinkClass('/Finance/Categories')}>
                                            <NavTooltip title={translations.financecategories}>
                                                <CategoryIcon />
                                            </NavTooltip>
                                            {translations.financecategories}
                                        </NavLink>
                                    </li>
                                )}
                                {(showFinanceIncomeExpenses || showPaymentModeReport) && (
                                    <li>
                                        <NavLink to="/Finance/GatewayTransactions" className={navLinkClass('/Finance/GatewayTransactions')}>
                                            <NavTooltip title={translations.gatewaytransactions}>
                                                <ReceiptLongIcon />
                                            </NavTooltip>
                                            {translations.gatewaytransactions}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category: Assets */}
                {showAssetCategory && (
                    <>
                        <NavTooltip title={translations.assets}>
                            <div className={`category-trigger ${pathname.startsWith('/Asset') ? 'active-category' : ''}`} onClick={() => toggleCategory('asset')}>
                                <div className="category-trigger-left">
                                    <ApartmentIcon className="category-icon" />
                                    {!isCollapsed && (
                                        <span className="category-title category-title-flex">
                                            {translations.assets}
                                            {!hasAssetAccess && (
                                                <PremiumBadge title={translations.premiumfeature} />
                                            )}
                                        </span>
                                    )}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.asset} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.asset && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showAssets && (
                                    <li>
                                        <NavLink to="/Asset/Assets" className={navLinkClass('/Asset/Assets')}>
                                            <NavTooltip title={translations.assets}>
                                                <ApartmentIcon />
                                            </NavTooltip>
                                            {translations.assets}
                                        </NavLink>
                                    </li>
                                )}
                                {showAssetCategories && (
                                    <li>
                                        <NavLink to="/Asset/Categories" className={navLinkClass('/Asset/Categories')}>
                                            <NavTooltip title={translations.categories}>
                                                <CategoryIcon />
                                            </NavTooltip>
                                            {translations.categories}
                                        </NavLink>
                                    </li>
                                )}
                                {showAssetMaintenance && (
                                    <li>
                                        <NavLink to="/Asset/Maintenance" className={navLinkClass('/Asset/Maintenance')}>
                                            <NavTooltip title={translations.maintenance}>
                                                <BuildIcon />
                                            </NavTooltip>
                                            {translations.maintenance}
                                        </NavLink>
                                    </li>
                                )}
                                {showAssetTransfers && (
                                    <li>
                                        <NavLink to="/Asset/Transfers" className={navLinkClass('/Asset/Transfers')}>
                                            <NavTooltip title={translations.transfers}>
                                                <SyncAltIcon />
                                            </NavTooltip>
                                            {translations.transfers}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category: Marketing (Promotions & Upcoming Loyalty Modules) */}
                {showMarketingCategory && (
                    <>
                        <NavTooltip title={translations.Marketing}>
                            <div className={`category-trigger ${activeCategory === 'marketing' ? 'active-category' : ''}`} onClick={() => toggleCategory('marketing')}>
                                <div className="category-trigger-left">
                                    <CampaignIcon className="category-icon" />
                                    {!isCollapsed && <span className="category-title">{translations.Marketing}</span>}
                                </div>
                                {!isCollapsed && (
                                    <span className="category-chevron">
                                        <CategoryChevron isExpanded={expandedCategories.marketing} />
                                    </span>
                                )}
                            </div>
                        </NavTooltip>
                        <div className={`submenu ${(expandedCategories.marketing && !isCollapsed) ? 'expanded' : ''}`}>
                            <div className="submenu-content">
                                {showCoupons && (
                                    <li>
                                        <NavLink to="/Marketing/Coupons" className={navLinkClass('/Marketing/Coupons')}>
                                            <NavTooltip title={!hasCouponAccess ? `${translations.coupons || translations.coupon} (${translations.premiumfeature})` : (translations.coupons || translations.coupon)}>
                                                <LocalOfferIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.coupons || translations.coupon}</span>
                                                {!hasCouponAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showMembership && (
                                    <li>
                                        <NavLink to="/Marketing/Membership" className={navLinkClass('/Marketing/Membership')}>
                                            <NavTooltip title={!hasMembershipAccess ? `${translations.membership} (${translations.premiumfeature})` : (translations.membership)}>
                                                <CardMembershipIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.membership}</span>
                                                {!hasMembershipAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showRewards && (
                                    <li>
                                        <NavLink to="/Marketing/Rewards" className={navLinkClass('/Marketing/Rewards')}>
                                            <NavTooltip title={!hasRewardsAccess ? `${translations.loyaltyrewards} (${translations.premiumfeature})` : translations.loyaltyrewards}>
                                                <StarsIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.loyaltyrewards}</span>
                                                {!hasRewardsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showGiftCards && (
                                    <li>
                                        <NavLink to="/Marketing/GiftCards" className={navLinkClass('/Marketing/GiftCards')}>
                                            <NavTooltip title={!hasGiftCardsAccess ? `${translations.giftcards} (${translations.premiumfeature})` : translations.giftcards}>
                                                <CardGiftcardIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.giftcards}</span>
                                                {!hasGiftCardsAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showCashback && (
                                    <li>
                                        <NavLink to="/Marketing/Cashback" className={navLinkClass('/Marketing/Cashback')}>
                                            <NavTooltip title={!hasCashbackAccess ? `${translations.cashback} (${translations.premiumfeature})` : translations.cashback}>
                                                <AccountBalanceWalletIcon />
                                            </NavTooltip>
                                            <span className="submenu-item-label">
                                                <span className="label-text">{translations.cashback}</span>
                                                {!hasCashbackAccess && (
                                                    <PremiumBadge title={translations.premiumfeature} />
                                                )}
                                            </span>
                                        </NavLink>
                                    </li>
                                )}
                                {showBanners && (
                                    <li>
                                        <NavLink to="/Marketing/Banners" className={navLinkClass('/Marketing/Banners')}>
                                            <NavTooltip title={translations.Banners}>
                                                <ViewCarouselIcon />
                                            </NavTooltip>
                                            {translations.Banners}
                                        </NavLink>
                                    </li>
                                )}
                                {!isManager && (
                                    <li>
                                        <NavLink to="/Marketing/Subscribers" className={navLinkClass('/Marketing/Subscribers')}>
                                            <NavTooltip title={translations.Subscribers}>
                                                <MarkEmailReadOutlinedIcon />
                                            </NavTooltip>
                                            {translations.Subscribers}
                                        </NavLink>
                                    </li>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* Category 4.5: AI Intelligence */}
                {canView('aiInsights') && (
                    <li>
                        <NavLink to="/AI/Insights" className={navLinkClass('/AI/Insights')}>
                            <NavTooltip title={!hasAiAccess ? `${translations.aiinsights} (${translations.premiumfeature})` : translations.aiinsights}>
                                <AutoAwesomeIcon className="category-icon" />
                            </NavTooltip>
                            {!isCollapsed && (
                                <span className="submenu-item-label">
                                    <span className="label-text">{translations.aiinsights}</span>
                                    {!hasAiAccess && <PremiumBadge title={translations.premiumfeature} />}
                                </span>
                            )}
                        </NavLink>
                    </li>
                )}

                {/* Category 5: Report (Reports Hub) */}
                {showReportCategory && (
                    <li>
                        <NavLink to="/Report" className={navLinkClass('/Report')}>
                            <NavTooltip title={translations.Report}>
                                <TrendingUpIcon className="category-icon" />
                            </NavTooltip>
                            {!isCollapsed && translations.Report}
                        </NavLink>
                    </li>
                )}

                {/* Category 6: Setting (Direct Link) */}
                <li>
                    <NavLink to="/System/Setting" className={navLinkClass('/System/Setting')}>
                        <NavTooltip title={translations.Setting}>
                            <SettingsIcon className="category-icon" />
                        </NavTooltip>
                        {!isCollapsed && translations.Setting}
                    </NavLink>
                </li>
            </ul>
        </nav>
    </>);
};

export default OwnerNavbar;