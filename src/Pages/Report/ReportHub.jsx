import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AssessmentIcon from '@mui/icons-material/Assessment';
import HistoryIcon from '@mui/icons-material/History';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import DateRangeIcon from '@mui/icons-material/DateRange';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import PaymentsIcon from '@mui/icons-material/Payments';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import CategoryIcon from '@mui/icons-material/Category';
import TuneIcon from '@mui/icons-material/Tune';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import TableBarIcon from '@mui/icons-material/TableBar';
import PeopleIcon from '@mui/icons-material/People';
import DeliveryDiningIcon from '@mui/icons-material/DeliveryDining';
import RateReviewIcon from '@mui/icons-material/RateReview';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import FastfoodIcon from '@mui/icons-material/Fastfood';
import GroupsIcon from '@mui/icons-material/Groups';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import CancelIcon from '@mui/icons-material/Cancel';
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import ApartmentIcon from '@mui/icons-material/Apartment';
import BuildIcon from '@mui/icons-material/Build';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import StarsIcon from '@mui/icons-material/Stars';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import SearchInput from '../Custom/SearchInput';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import '../../Scss/Report/reporthub.scss';

const ReportHub = () => {
    const { translations } = useLanguage();
    const { canView } = usePermissions();

    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('all'); // 'all' | 'sales' | 'menu' | 'dining'

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Report) document.title = translations.Report + " | " + softwareName;
    }, [translations, softwareName]);

    // Master list of all 16 reports with categories and metadata
    const allReports = useMemo(() => [
        // Group 1: Sales & Financial
        {
            id: 'revenue',
            title: translations.RevenueReports,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/RevenueReport',
            icon: TrendingUpIcon,
            colorClass: 'sales',
            show: canView('revenueReports'),
        },
        {
            id: 'dayclose',
            title: translations.DayCloseReport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/DayCloseReport',
            icon: AssessmentIcon,
            colorClass: 'sales',
            show: canView('dayCloseReport'),
        },
        {
            id: 'registershift',
            title: translations.RegisterShiftReport,
            desc: translations.RegisterShiftReportDesc,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/RegisterShiftReport',
            icon: PointOfSaleIcon,
            colorClass: 'sales',
            show: canView('dayCloseReport') || canView('registerShiftReport') || true,
        },
        {
            id: 'branch',
            title: translations.BranchWiseReport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/BranchWiseReport',
            icon: LocationCityIcon,
            colorClass: 'sales',
            show: canView('branchWiseReport'),
        },
        {
            id: 'date',
            title: translations.DateWiseReport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/DateWiseReport',
            icon: DateRangeIcon,
            colorClass: 'sales',
            show: canView('dateWiseReport'),
        },
        {
            id: 'tax',
            title: translations.TaxWiseReport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/TaxWiseReport',
            icon: ReceiptLongIcon,
            colorClass: 'sales',
            show: canView('taxWiseReport'),
        },
        {
            id: 'payment',
            title: translations.PaymentModeReport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/PaymentModeReport',
            icon: PaymentsIcon,
            colorClass: 'sales',
            show: canView('paymentModeReport'),
        },
        {
            id: 'gatewaytransactions',
            title: translations.gatewaytransactions,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/GatewayTransactionsReport',
            icon: ReceiptLongIcon,
            colorClass: 'sales',
            show: canView('paymentModeReport'),
        },
        {
            id: 'charges',
            title: translations.AdditionalChargesReport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/AdditionalChargesReport',
            icon: PaymentsIcon,
            colorClass: 'sales',
            show: canView('additionalChargesReport'),
        },
        {
            id: 'profitandloss',
            title: translations.profitandlossreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/ProfitAndLossReport',
            icon: MonetizationOnIcon,
            colorClass: 'sales',
            show: canView('profitAndLossReport'),
        },
        {
            id: 'expenseandincome',
            title: translations.expenseandincomereport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/ExpenseAndIncomeReport',
            icon: PaymentsIcon,
            colorClass: 'sales',
            show: canView('expenseAndIncomeReport'),
        },
        {
            id: 'apaging',
            title: translations.apagingreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/APAgingReport',
            icon: MonetizationOnIcon,
            colorClass: 'sales',
            show: canView('apAgingReport'),
        },
        {
            id: 'supplierspend',
            title: translations.supplierspendreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/SupplierSpendReport',
            icon: TrendingUpIcon,
            colorClass: 'sales',
            show: canView('supplierSpendReport'),
        },
        {
            id: 'cancellation',
            title: translations.ordercancellationreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/OrderCancellationReport',
            icon: CancelIcon,
            colorClass: 'sales',
            show: canView('orderCancellationReport'),
        },
        {
            id: 'couponusage',
            title: translations.couponusagereport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/CouponUsageReport',
            icon: LocalOfferIcon,
            colorClass: 'sales',
            show: canView('couponUsageReport') || canView('coupon'),
        },
        {
            id: 'membershipreport',
            title: translations.membershipreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/MembershipReport',
            icon: CardMembershipIcon,
            colorClass: 'sales',
            show: canView('membershipReport') || canView('membership'),
        },
        {
            id: 'loyaltyreport',
            title: translations.loyaltyreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/LoyaltyReport',
            icon: StarsIcon,
            colorClass: 'sales',
            show: canView('loyaltyReport'),
        },
        {
            id: 'giftcardliabilityreport',
            title: translations.gcliabilityreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/GiftCardLiabilityReport',
            icon: CardGiftcardIcon,
            colorClass: 'sales',
            show: canView('giftCardLiabilityReport'),
        },
        {
            id: 'cashbackwalletreport',
            title: translations.cbwalletreport,
            category: 'sales',
            categoryLabel: translations.salesrevenue,
            path: '/Report/CashbackWalletReport',
            icon: AccountBalanceWalletIcon,
            colorClass: 'sales',
            show: canView('cashbackWalletReport'),
        },

        // Group 2: Menu & Operations
        {
            id: 'item',
            title: translations.ItemWiseReport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/ItemWiseReport',
            icon: RestaurantMenuIcon,
            colorClass: 'menu',
            show: canView('itemWiseReport'),
        },
        {
            id: 'category',
            title: translations.CategoryWiseReport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/CategoryWiseReport',
            icon: CategoryIcon,
            colorClass: 'menu',
            show: canView('categoryWiseReport'),
        },
        {
            id: 'menumatrix',
            title: translations.MenuEngineeringReport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/MenuEngineeringReport',
            icon: TrendingUpIcon,
            colorClass: 'menu',
            show: canView('menuEngineeringReport'),
        },
        {
            id: 'foodcostvariance',
            title: translations.foodcostreport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/FoodCostVarianceReport',
            icon: FastfoodIcon,
            colorClass: 'menu',
            show: canView('foodCostVarianceReport'),
        },
        {
            id: 'wastage',
            title: translations.WastageReport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/WastageReport',
            icon: TuneIcon,
            colorClass: 'menu',
            show: canView('wastageReport'),
        },
        {
            id: 'hourly',
            title: translations.HourlyReport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/HourlyReport',
            icon: AccessTimeIcon,
            colorClass: 'menu',
            show: canView('hourlyReport'),
        },
        {
            id: 'kitchenspeed',
            title: translations.kitchenspeedreport,
            category: 'menu',
            categoryLabel: translations.menuoperations,
            path: '/Report/KitchenSpeedReport',
            icon: AccessTimeIcon,
            colorClass: 'menu',
            show: canView('kitchenSpeedReport'),
        },

        // Group 3: Dining & Guests
        {
            id: 'table',
            title: translations.TableUtilizationReport,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/TableUtilizationReport',
            icon: TableBarIcon,
            colorClass: 'dining',
            show: canView('tableUtilizationReport'),
        },
        {
            id: 'customer',
            title: translations.CustomerFrequencyReport,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/CustomerFrequencyReport',
            icon: PeopleIcon,
            colorClass: 'dining',
            show: canView('customerFrequencyReport'),
        },
        {
            id: 'ordertype',
            title: translations.OrderTypeWiseReport,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/OrderTypeWiseReport',
            icon: DeliveryDiningIcon,
            colorClass: 'dining',
            show: canView('orderTypeWiseReport'),
        },
        {
            id: 'driverperformance',
            title: translations.driverperformancereport,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/DriverPerformanceReport',
            icon: TwoWheelerIcon,
            colorClass: 'dining',
            show: canView('driverPerformanceReport'),
        },
        {
            id: 'reservationanalytics',
            title: translations.reservationanalyticsreport,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/ReservationAnalyticsReport',
            icon: EventAvailableIcon,
            colorClass: 'dining',
            show: canView('reservationAnalyticsReport'),
        },
        {
            id: 'staffperformance',
            title: translations.staffperformancereport,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/StaffPerformanceReport',
            icon: GroupsIcon,
            colorClass: 'dining',
            show: canView('staffPerformanceReport'),
        },
        {
            id: 'review',
            title: translations.Review,
            category: 'dining',
            categoryLabel: translations.diningguests,
            path: '/Report/Review',
            icon: RateReviewIcon,
            colorClass: 'dining',
            show: canView('review'),
        },

        // Group 4: Inventory & Stock
        {
            id: 'stockbalancereport',
            title: translations.stockbalancereport,
            category: 'inventory',
            categoryLabel: translations.inventory,
            path: '/Report/StockBalanceReport',
            icon: AssessmentIcon,
            colorClass: 'inventory',
            show: canView('stockBalanceReport'),
        },
        {
            id: 'stockledgermovement',
            title: translations.stockledgermovement,
            category: 'inventory',
            categoryLabel: translations.inventory,
            path: '/Report/StockLedgerReport',
            icon: HistoryIcon,
            colorClass: 'inventory',
            show: canView('stockLedgerReport'),
        },
        {
            id: 'lowstockreorder',
            title: translations.lowstockreport,
            category: 'inventory',
            categoryLabel: translations.inventory,
            path: '/Report/LowStockReport',
            icon: WarehouseIcon,
            colorClass: 'inventory',
            show: canView('lowStockReport'),
        },

        // Group 5: Finance
        {
            id: 'financereport',
            title: translations.financereport,
            category: 'finance',
            categoryLabel: translations.finance,
            path: '/Report/FinanceReport',
            icon: AccountBalanceWalletIcon,
            colorClass: 'finance',
            show: canView('financeReport'),
        },

        // Group 6: Asset Management
        {
            id: 'assetvaluationreport',
            title: translations.assetvaluationreport,
            category: 'assets',
            categoryLabel: translations.assetreports,
            path: '/Report/AssetValuationReport',
            icon: ApartmentIcon,
            colorClass: 'assets',
            show: canView('assetValuationReport'),
        },
        {
            id: 'assetmaintenancereport',
            title: translations.assetmaintenancereport,
            category: 'assets',
            categoryLabel: translations.assetreports,
            path: '/Report/AssetMaintenanceReport',
            icon: BuildIcon,
            colorClass: 'assets',
            show: canView('assetMaintenanceReport'),
        },
        {
            id: 'assettransferreport',
            title: translations.assettransferreport,
            category: 'assets',
            categoryLabel: translations.assetreports,
            path: '/Report/AssetTransferReport',
            icon: SwapHorizIcon,
            colorClass: 'assets',
            show: canView('assetTransferReport'),
        },
    ], [translations, canView]);

    // Permitted reports
    const permittedReports = useMemo(() => allReports.filter((r) => r.show), [allReports]);

    // Counts for tabs
    const counts = useMemo(() => {
        return {
            all: permittedReports.length,
            sales: permittedReports.filter((r) => r.category === 'sales').length,
            menu: permittedReports.filter((r) => r.category === 'menu').length,
            dining: permittedReports.filter((r) => r.category === 'dining').length,
            inventory: permittedReports.filter((r) => r.category === 'inventory').length,
            finance: permittedReports.filter((r) => r.category === 'finance').length,
            assets: permittedReports.filter((r) => r.category === 'assets').length,
        };
    }, [permittedReports]);

    // Filtered reports based on active tab and search query
    const filteredReports = useMemo(() => {
        let result = permittedReports;

        if (activeTab !== 'all') {
            result = result.filter((r) => r.category === activeTab);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            result = result.filter(
                (r) =>
                    (r.title || '').toLowerCase().includes(q) ||
                    (r.categoryLabel || '').toLowerCase().includes(q)
            );
        }

        return result;
    }, [permittedReports, activeTab, searchQuery]);

    const categoriesConfig = useMemo(() => [
        {
            key: 'sales',
            title: translations.salesrevenue,
            icon: MonetizationOnIcon,
            colorClass: 'sales',
            reports: filteredReports.filter((r) => r.category === 'sales'),
        },
        {
            key: 'menu',
            title: translations.menuoperations,
            icon: FastfoodIcon,
            colorClass: 'menu',
            reports: filteredReports.filter((r) => r.category === 'menu'),
        },
        {
            key: 'dining',
            title: translations.diningguests,
            icon: GroupsIcon,
            colorClass: 'dining',
            reports: filteredReports.filter((r) => r.category === 'dining'),
        },
        {
            key: 'inventory',
            title: translations.inventory,
            icon: WarehouseIcon,
            colorClass: 'inventory',
            reports: filteredReports.filter((r) => r.category === 'inventory'),
        },
        {
            key: 'finance',
            title: translations.finance,
            icon: AccountBalanceWalletIcon,
            colorClass: 'finance',
            reports: filteredReports.filter((r) => r.category === 'finance'),
        },
        {
            key: 'assets',
            title: translations.assetreports,
            icon: ApartmentIcon,
            colorClass: 'assets',
            reports: filteredReports.filter((r) => r.category === 'assets'),
        },
    ], [translations, filteredReports]);

    const activeSections = useMemo(() => {
        if (activeTab === 'all') {
            return categoriesConfig.filter((cat) => cat.reports.length > 0);
        }
        return categoriesConfig.filter((cat) => cat.key === activeTab && cat.reports.length > 0);
    }, [categoriesConfig, activeTab]);

    const renderReportItem = (report) => {
        const IconComponent = report.icon;
        return (
            <Link
                key={report.id}
                to={report.path}
                className={`report-item ${report.colorClass}`}
            >
                <div className="report-item-left">
                    <div className={`report-item-icon-box ${report.colorClass}`}>
                        <IconComponent className="report-item-icon" />
                    </div>
                    <span className="report-item-title">{report.title}</span>
                </div>
                <ChevronRightIcon className="report-item-arrow" />
            </Link>
        );
    };

    return (
        <div className="ReportHub-container">
            <div className="reporthub-container">
                <h6 className="reporthub-headingname">{translations.Report}</h6>
                <div className="reporthub-form-container">
                    <div className="reporthub-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    {/* Category Filter Pills */}
                    <div className="report-hub-tabs">
                        <button
                            type="button"
                            className={`report-hub-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
                            onClick={() => setActiveTab('all')}
                        >
                            <span>{translations.allreports}</span>
                            <span className="tab-pill-badge">{counts.all}</span>
                        </button>
                        <button
                            type="button"
                            className={`report-hub-tab-btn ${activeTab === 'sales' ? 'active' : ''}`}
                            onClick={() => setActiveTab('sales')}
                        >
                            <MonetizationOnIcon className="tab-icon" />
                            <span>{translations.salesrevenue}</span>
                            <span className="tab-pill-badge">{counts.sales}</span>
                        </button>
                        <button
                            type="button"
                            className={`report-hub-tab-btn ${activeTab === 'menu' ? 'active' : ''}`}
                            onClick={() => setActiveTab('menu')}
                        >
                            <FastfoodIcon className="tab-icon" />
                            <span>{translations.menuoperations}</span>
                            <span className="tab-pill-badge">{counts.menu}</span>
                        </button>
                        <button
                            type="button"
                            className={`report-hub-tab-btn ${activeTab === 'dining' ? 'active' : ''}`}
                            onClick={() => setActiveTab('dining')}
                        >
                            <GroupsIcon className="tab-icon" />
                            <span>{translations.diningguests}</span>
                            <span className="tab-pill-badge">{counts.dining}</span>
                        </button>
                        {counts.inventory > 0 && (
                            <button
                                type="button"
                                className={`report-hub-tab-btn ${activeTab === 'inventory' ? 'active' : ''}`}
                                onClick={() => setActiveTab('inventory')}
                            >
                                <WarehouseIcon className="tab-icon" />
                                <span>{translations.inventory}</span>
                                <span className="tab-pill-badge">{counts.inventory}</span>
                            </button>
                        )}
                        {counts.finance > 0 && (
                            <button
                                type="button"
                                className={`report-hub-tab-btn ${activeTab === 'finance' ? 'active' : ''}`}
                                onClick={() => setActiveTab('finance')}
                            >
                                <AccountBalanceWalletIcon className="tab-icon" />
                                <span>{translations.finance}</span>
                                <span className="tab-pill-badge">{counts.finance}</span>
                            </button>
                        )}
                        {counts.assets > 0 && (
                            <button
                                type="button"
                                className={`report-hub-tab-btn ${activeTab === 'assets' ? 'active' : ''}`}
                                onClick={() => setActiveTab('assets')}
                            >
                                <ApartmentIcon className="tab-icon" />
                                <span>{translations.assetreports}</span>
                                <span className="tab-pill-badge">{counts.assets}</span>
                            </button>
                        )}
                    </div>

                    {/* Category-Wise Cards Section */}
                    {filteredReports.length === 0 ? (
                        <div className="report-hub-empty-state">
                            <h3 className="empty-title">{translations.noreportsfound}</h3>
                            {searchQuery && (
                                <button
                                    type="button"
                                    className="empty-clear-btn"
                                    onClick={() => setSearchQuery('')}
                                >
                                    {translations.clearsearchquery}
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="report-category-cards-stack">
                            {activeSections.map((section) => {
                                const HeaderIcon = section.icon;
                                return (
                                    <div key={section.key} className={`report-category-card ${section.colorClass}`}>
                                        <div className="category-card-header">
                                            <div className="category-card-header-left">
                                                <div className={`category-icon-box ${section.colorClass}`}>
                                                    <HeaderIcon className="category-icon" />
                                                </div>
                                                <h2 className="category-card-title">{section.title}</h2>
                                                <span className="category-card-count">({section.reports.length})</span>
                                            </div>
                                        </div>
                                        <div className="report-items-grid">
                                            {section.reports.map(renderReportItem)}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ReportHub;