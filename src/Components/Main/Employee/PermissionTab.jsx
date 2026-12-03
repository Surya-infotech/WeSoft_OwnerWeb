import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AddBusinessIcon from '@mui/icons-material/AddBusiness';
import BadgeIcon from '@mui/icons-material/Badge';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DashboardCustomizeIcon from '@mui/icons-material/DashboardCustomize';
import DateRangeIcon from '@mui/icons-material/DateRange';
import CategoryIcon from '@mui/icons-material/Category';
import DeckIcon from '@mui/icons-material/Deck';
import FastfoodIcon from '@mui/icons-material/Fastfood';
import LibraryAddIcon from '@mui/icons-material/LibraryAdd';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import LunchDiningIcon from '@mui/icons-material/LunchDining';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import PeopleIcon from '@mui/icons-material/People';
import RateReviewIcon from '@mui/icons-material/RateReview';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import RoomServiceIcon from '@mui/icons-material/RoomService';
import SecurityIcon from '@mui/icons-material/Security';
import TableBarIcon from '@mui/icons-material/TableBar';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import SyncAltIcon from '@mui/icons-material/SyncAlt';
import TuneIcon from '@mui/icons-material/Tune';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import ScaleIcon from '@mui/icons-material/Scale';
import AssessmentIcon from '@mui/icons-material/Assessment';
import SaveIcon from '@mui/icons-material/Save';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import RemoveDoneIcon from '@mui/icons-material/RemoveDone';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import PaymentsIcon from '@mui/icons-material/Payments';
import DeliveryDiningIcon from '@mui/icons-material/DeliveryDining';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import HistoryIcon from '@mui/icons-material/History';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import CancelIcon from '@mui/icons-material/Cancel';
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import ApartmentIcon from '@mui/icons-material/Apartment';
import BuildIcon from '@mui/icons-material/Build';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import ViewCarouselIcon from '@mui/icons-material/ViewCarousel';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import { Checkbox, CircularProgress } from '@mui/material';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import WarningModal from '../../../Pages/Custom/WarningModal';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import usePermissions from '../../../Hooks/usePermissions';

const ACTIONS = ['view', 'add', 'edit', 'delete', 'export'];

const getPageActions = (page) => {
    if (!page.hiddenActions) return ACTIONS;
    return ACTIONS.filter((act) => !page.hiddenActions.includes(act));
};

const PermissionTab = ({ employeeData }) => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { canEdit } = usePermissions();
    const navigate = useNavigate();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [selectedCategory, setSelectedCategory] = useState('all');
    const [permissionsState, setPermissionsState] = useState({});
    const [initialPermissions, setInitialPermissions] = useState({});
    const [fetching, setFetching] = useState(true);
    const [saving, setSaving] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const permissionPages = useMemo(() => [
        // 1. Main Module
        {
            id: 'order',
            name: translations.Order,
            category: translations.Main,
            categoryKey: 'main',
            icon: RoomServiceIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'tableReservation',
            name: translations.tablereservation,
            category: translations.Main,
            categoryKey: 'main',
            icon: TableRestaurantIcon,
            hiddenActions: ['add', 'delete']
        },
        {
            id: 'tableOrders',
            name: translations.tableorders,
            category: translations.Main,
            categoryKey: 'main',
            icon: ReceiptLongIcon,
            hiddenActions: ['add', 'edit', 'delete', 'export']
        },

        // 2. Management Module
        {
            id: 'branch',
            name: translations.Branches,
            category: translations.Management,
            categoryKey: 'management',
            icon: AddBusinessIcon
        },
        {
            id: 'employee',
            name: translations.Employee,
            category: translations.Management,
            categoryKey: 'management',
            icon: BadgeIcon
        },
        {
            id: 'customer',
            name: translations.Customer,
            category: translations.Management,
            categoryKey: 'management',
            icon: PeopleIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'banner',
            name: translations.Banners,
            category: translations.System,
            categoryKey: 'system',
            icon: ViewCarouselIcon
        },
        {
            id: 'coupon',
            name: translations.coupons || translations.coupon,
            category: translations.System,
            categoryKey: 'system',
            icon: LocalOfferIcon
        },
        {
            id: 'membership',
            name: translations.memberships || translations.membership,
            category: translations.System,
            categoryKey: 'system',
            icon: CardMembershipIcon
        },

        // 3. Menu Module
        {
            id: 'item',
            name: translations.Item,
            category: translations.Menu,
            categoryKey: 'menu',
            icon: LunchDiningIcon
        },
        {
            id: 'dealsBundles',
            name: translations.DealsandBundles,
            category: translations.Menu,
            categoryKey: 'menu',
            icon: FastfoodIcon
        },
        {
            id: 'menu',
            name: translations.Menu,
            category: translations.Menu,
            categoryKey: 'menu',
            icon: MenuBookIcon,
            hiddenActions: ['export']
        },
        {
            id: 'itemCategory',
            name: translations.ItemCategory,
            category: translations.Menu,
            categoryKey: 'menu',
            icon: DashboardCustomizeIcon,
            hiddenActions: ['export']
        },
        {
            id: 'addOns',
            name: translations.AddOns,
            category: translations.Menu,
            categoryKey: 'menu',
            icon: LibraryAddIcon,
            hiddenActions: ['export']
        },

        // 4. Manage Tables Module
        {
            id: 'area',
            name: translations.areas,
            category: translations.managetables,
            categoryKey: 'manageTables',
            icon: DeckIcon
        },
        {
            id: 'table',
            name: translations.tables,
            category: translations.managetables,
            categoryKey: 'manageTables',
            icon: TableBarIcon
        },

        // 5. Inventory Module
        {
            id: 'inventoryDashboard',
            name: translations.inventorydashboard,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: Inventory2Icon,
            hiddenActions: ['add', 'edit', 'delete', 'export']
        },
        {
            id: 'inventoryIngredients',
            name: translations.inventoryitems,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: WarehouseIcon,
            hiddenActions: ['export']
        },
        {
            id: 'inventoryRecipes',
            name: translations.recipesbom,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: MenuBookIcon,
            hiddenActions: ['export']
        },
        {
            id: 'inventoryPurchases',
            name: translations.purchasesinward,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: ReceiptLongIcon,
            hiddenActions: ['export']
        },
        {
            id: 'inventoryTransfers',
            name: translations.stocktransfers,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: SyncAltIcon,
            hiddenActions: ['edit', 'export']
        },
        {
            id: 'inventoryAdjustments',
            name: translations.stockadjustments,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: TuneIcon,
            hiddenActions: ['edit', 'delete', 'export']
        },
        {
            id: 'inventorySuppliers',
            name: translations.suppliers,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: LocalShippingIcon,
            hiddenActions: ['export']
        },
        {
            id: 'inventoryUnits',
            name: translations.units,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: ScaleIcon,
            hiddenActions: ['export']
        },
        {
            id: 'inventoryCategories',
            name: translations.categories,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: CategoryIcon,
            hiddenActions: ['export']
        },
        {
            id: 'inventoryReports',
            name: translations.inventoryreports,
            category: translations.inventory,
            categoryKey: 'inventory',
            icon: AssessmentIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },

        // Finance Module
        {
            id: 'financeIncomeExpenses',
            name: translations.incomeandexpenses,
            category: translations.finance,
            categoryKey: 'finance',
            icon: TrendingUpIcon,
            hiddenActions: ['export']
        },
        {
            id: 'financeCategories',
            name: translations.financecategories,
            category: translations.finance,
            categoryKey: 'finance',
            icon: CategoryIcon,
            hiddenActions: ['export']
        },

        // Asset Module
        {
            id: 'asset',
            name: translations.assets,
            category: translations.assets,
            categoryKey: 'asset',
            icon: ApartmentIcon,
            hiddenActions: []
        },
        {
            id: 'assetMaintenance',
            name: translations.assetMaintenance,
            category: translations.assets,
            categoryKey: 'asset',
            icon: BuildIcon,
            hiddenActions: ['edit']
        },
        {
            id: 'assetCategories',
            name: translations.assetCategories,
            category: translations.assets,
            categoryKey: 'asset',
            icon: CategoryIcon,
            hiddenActions: ['export']
        },
        {
            id: 'assetTransfers',
            name: translations.transfers,
            category: translations.assets,
            categoryKey: 'asset',
            icon: SyncAltIcon,
            hiddenActions: ['delete']
        },

        // 6. Report Module (All system reports)
        {
            id: 'revenueReports',
            name: translations.RevenueReports,
            category: translations.Report,
            categoryKey: 'report',
            icon: TrendingUpIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'branchWiseReport',
            name: translations.BranchWiseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: LocationCityIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'dateWiseReport',
            name: translations.DateWiseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: DateRangeIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'itemWiseReport',
            name: translations.ItemWiseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: RestaurantMenuIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'categoryWiseReport',
            name: translations.CategoryWiseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: CategoryIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'taxWiseReport',
            name: translations.TaxWiseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: ReceiptLongIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'paymentModeReport',
            name: translations.PaymentModeReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: PaymentsIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'orderTypeWiseReport',
            name: translations.OrderTypeWiseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: DeliveryDiningIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'hourlyReport',
            name: translations.HourlyReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: AccessTimeIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'review',
            name: translations.Review,
            category: translations.Report,
            categoryKey: 'report',
            icon: RateReviewIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'dayCloseReport',
            name: translations.DayCloseReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: AssessmentIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'additionalChargesReport',
            name: translations.AdditionalChargesReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: PaymentsIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'tableUtilizationReport',
            name: translations.TableUtilizationReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: TableBarIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'menuEngineeringReport',
            name: translations.MenuEngineeringReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: TrendingUpIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'customerFrequencyReport',
            name: translations.CustomerFrequencyReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: PeopleIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'orderCancellationReport',
            name: translations.ordercancellationreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: CancelIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'couponUsageReport',
            name: translations.couponusagereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: LocalOfferIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'membershipReport',
            name: translations.membershipreport ,
            category: translations.Report,
            categoryKey: 'report',
            icon: CardMembershipIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'driverPerformanceReport',
            name: translations.driverperformancereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: TwoWheelerIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'reservationAnalyticsReport',
            name: translations.reservationanalyticsreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: EventAvailableIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'wastageReport',
            name: translations.WastageReport,
            category: translations.Report,
            categoryKey: 'report',
            icon: TuneIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'profitAndLossReport',
            name: translations.profitandlossreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: PaymentsIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'staffPerformanceReport',
            name: translations.staffperformancereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: BadgeIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'kitchenSpeedReport',
            name: translations.kitchenspeedreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: AccessTimeIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'expenseAndIncomeReport',
            name: translations.expenseandincomereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: PaymentsIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'stockBalanceReport',
            name: translations.stockbalancereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: AssessmentIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'stockLedgerReport',
            name: translations.stockledgermovement,
            category: translations.Report,
            categoryKey: 'report',
            icon: HistoryIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'lowStockReport',
            name: translations.lowstockreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: WarehouseIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'foodCostVarianceReport',
            name: translations.foodcostreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: FastfoodIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'apAgingReport',
            name: translations.apagingreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: MonetizationOnIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'supplierSpendReport',
            name: translations.supplierspendreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: TrendingUpIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'financeReport',
            name: translations.financereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: AccountBalanceWalletIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'assetValuationReport',
            name: translations.assetvaluationreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: ApartmentIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'assetMaintenanceReport',
            name: translations.assetmaintenancereport,
            category: translations.Report,
            categoryKey: 'report',
            icon: BuildIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
        {
            id: 'assetTransferReport',
            name: translations.assettransferreport,
            category: translations.Report,
            categoryKey: 'report',
            icon: SwapHorizIcon,
            hiddenActions: ['add', 'edit', 'delete']
        },
    ], [translations]);

    const categories = useMemo(() => [
        { id: 'all', label: translations.allpages },
        { id: 'main', label: translations.Main },
        { id: 'management', label: translations.Management },
        { id: 'menu', label: translations.Menu },
        { id: 'manageTables', label: translations.managetables },
        { id: 'inventory', label: translations.inventory },
        { id: 'finance', label: translations.finance },
        { id: 'asset', label: translations.assets },
        { id: 'report', label: translations.Report },
        { id: 'system', label: translations.System }
    ], [translations]);

    // Build default permissions matrix (all applicable true for manager)
    const buildDefaultMatrix = useMemo(() => {
        const matrix = {};
        permissionPages.forEach((p) => {
            const applicable = getPageActions(p);
            matrix[p.id] = {
                view: applicable.includes('view'),
                add: applicable.includes('add'),
                edit: applicable.includes('edit'),
                delete: applicable.includes('delete'),
                export: applicable.includes('export')
            };
        });
        return matrix;
    }, [permissionPages]);

    // Fetch saved permissions on mount
    useEffect(() => {
        const employeeId = employeeData?._id;
        if (!employeeId || !ownerId) {
            setFetching(false);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchPermissions = async () => {
            setFetching(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetEmployeePermissions/${ownerId}/${employeeId}`, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin'
                    }
                });

                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok && data?.permissions && Object.keys(data.permissions).length > 0) {
                    // Only map pages that exist in the active permissionPages list
                    const merged = {};
                    permissionPages.forEach((p) => {
                        const applicable = getPageActions(p);
                        let sourcePerm = data.permissions[p.id];
                        if (sourcePerm) {
                            merged[p.id] = {
                                view: applicable.includes('view') ? Boolean(sourcePerm?.view) : false,
                                add: applicable.includes('add') ? Boolean(sourcePerm?.add) : false,
                                edit: applicable.includes('edit') ? Boolean(sourcePerm?.edit) : false,
                                delete: applicable.includes('delete') ? Boolean(sourcePerm?.delete) : false,
                                export: applicable.includes('export') ? Boolean(sourcePerm?.export) : false
                            };
                        } else {
                            merged[p.id] = {
                                view: applicable.includes('view'),
                                add: applicable.includes('add'),
                                edit: applicable.includes('edit'),
                                delete: applicable.includes('delete'),
                                export: applicable.includes('export')
                            };
                        }
                    });
                    setPermissionsState(merged);
                    setInitialPermissions(JSON.parse(JSON.stringify(merged)));
                } else {
                    setPermissionsState(buildDefaultMatrix);
                    setInitialPermissions(JSON.parse(JSON.stringify(buildDefaultMatrix)));
                }
            } catch {
                setPermissionsState(buildDefaultMatrix);
                setInitialPermissions(JSON.parse(JSON.stringify(buildDefaultMatrix)));
            } finally {
                setFetching(false);
            }
        };

        fetchPermissions();
    }, [employeeData?._id, ownerId, token, logoutUser, navigate, adminPanelBackendPath, buildDefaultMatrix, permissionPages]);

    // Filtered pages for table display
    const filteredPages = useMemo(() => {
        if (selectedCategory === 'all') return permissionPages;
        return permissionPages.filter((item) => item.categoryKey === selectedCategory);
    }, [permissionPages, selectedCategory]);

    const isDirty = useMemo(() => {
        return JSON.stringify(permissionsState) !== JSON.stringify(initialPermissions);
    }, [permissionsState, initialPermissions]);

    // Checkbox Handlers
    const handlePermissionChange = (pageId, actionKey, checked) => {
        setPermissionsState((prev) => ({
            ...prev,
            [pageId]: {
                ...(prev[pageId] || { view: false, add: false, edit: false, delete: false, export: false }),
                [actionKey]: checked
            }
        }));
    };


    // Row Bulk Toggle
    const isRowAllChecked = (page) => {
        const row = permissionsState[page.id] || {};
        const applicableActions = getPageActions(page);
        return applicableActions.length > 0 && applicableActions.every((act) => Boolean(row[act]));
    };

    const handleRowToggle = (page) => {
        if (!canEdit('employee')) return;
        const allChecked = isRowAllChecked(page);
        const nextVal = !allChecked;
        const applicableActions = getPageActions(page);

        setPermissionsState((prev) => ({
            ...prev,
            [page.id]: {
                view: applicableActions.includes('view') ? nextVal : false,
                add: applicableActions.includes('add') ? nextVal : false,
                edit: applicableActions.includes('edit') ? nextVal : false,
                delete: applicableActions.includes('delete') ? nextVal : false,
                export: applicableActions.includes('export') ? nextVal : false
            }
        }));
    };

    // Global Grant All
    const handleGrantAll = () => {
        setPermissionsState((prev) => {
            const next = { ...prev };
            permissionPages.forEach((p) => {
                const applicable = getPageActions(p);
                next[p.id] = {
                    view: applicable.includes('view'),
                    add: applicable.includes('add'),
                    edit: applicable.includes('edit'),
                    delete: applicable.includes('delete'),
                    export: applicable.includes('export')
                };
            });
            return next;
        });
    };

    // Global Revoke All
    const handleRevokeAll = () => {
        setPermissionsState((prev) => {
            const next = { ...prev };
            permissionPages.forEach((p) => {
                next[p.id] = { view: false, add: false, edit: false, delete: false, export: false };
            });
            return next;
        });
    };

    // Reset back to initial
    const handleReset = () => {
        setPermissionsState(JSON.parse(JSON.stringify(initialPermissions)));
    };

    // Save Permissions API
    const handleSavePermissions = async () => {
        const employeeId = employeeData?._id;
        if (!employeeId) return;

        if (!CheckToken(token, logoutUser, navigate)) return;
        setSaving(true);
        setAlertMessage('');

        try {
            const sanitizedPermissions = {};
            permissionPages.forEach((p) => {
                const applicable = getPageActions(p);
                const row = permissionsState[p.id] || {};
                sanitizedPermissions[p.id] = {
                    view: applicable.includes('view') ? Boolean(row.view) : false,
                    add: applicable.includes('add') ? Boolean(row.add) : false,
                    edit: applicable.includes('edit') ? Boolean(row.edit) : false,
                    delete: applicable.includes('delete') ? Boolean(row.delete) : false,
                    export: applicable.includes('export') ? Boolean(row.export) : false
                };
            });

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UpdateEmployeePermissions/${ownerId}/${employeeId}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin'
                },
                body: JSON.stringify({
                    permissions: sanitizedPermissions
                })
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setPermissionsState(sanitizedPermissions);
                setInitialPermissions(JSON.parse(JSON.stringify(sanitizedPermissions)));
                setAlertMessage(translations.permissionssavedsuccessfully);
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setSaving(false);
        }
    };

    if (fetching) {
        return (
            <div className="permissions-loading-wrapper">
                <LoadingSpinner />
            </div>
        );
    }

    return (
        <>
            {alertMessage && (<AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />)}
            {showWarning && (<WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />)}

            <div className="permission-tab-content">

                {/* Header Banner */}
                <div className="permission-header-banner">
                    <div className="banner-left">
                        <div className="shield-icon-wrapper">
                            <SecurityIcon className="shield-icon" />
                        </div>
                        <div className="banner-info">
                            <div className="banner-title-row">
                                <h5 className="banner-title">{translations.pagespermission}</h5>
                                <span className="role-chip">
                                    <VerifiedUserIcon className="role-chip-icon" />
                                    {translations.manager}
                                </span>
                            </div>
                            <p className="banner-subtitle">
                                {translations.managerpermissiondesc}
                            </p>
                        </div>
                    </div>

                    {/* Save Button Header Action */}
                    <div className="banner-right-actions">
                        {canEdit('employee') && isDirty && (
                            <button
                                type="button"
                                className="permission-btn reset-btn"
                                onClick={handleReset}
                                disabled={saving}
                            >
                                <RestartAltIcon className="btn-icon" />
                                {translations.reset}
                            </button>
                        )}
                        {canEdit('employee') && (
                            <button
                                type="button"
                                className={`permission-btn save-btn ${isDirty ? 'is-dirty' : ''}`}
                                onClick={handleSavePermissions}
                                disabled={saving || !isDirty}
                            >
                                {saving ? (
                                    <CircularProgress size={16} color="inherit" />
                                ) : (
                                    <SaveIcon className="btn-icon" />
                                )}
                                <span>{translations.savepermissions}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Filter, Search & Bulk Actions Bar */}
                <div className="permission-toolbar">
                    <div className="category-pills">
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                className={`pill-button ${selectedCategory === cat.id ? 'active' : ''}`}
                                onClick={() => setSelectedCategory(cat.id)}
                            >
                                {cat.label}
                            </button>
                        ))}
                    </div>

                    <div className="toolbar-right-group">
                        {canEdit('employee') && (
                            <div className="bulk-actions-group">
                                <button
                                    type="button"
                                    className="bulk-action-btn grant-btn"
                                    onClick={handleGrantAll}
                                    title={translations.grantall}
                                >
                                    <DoneAllIcon className="btn-icon" />
                                    <span>{translations.grantall}</span>
                                </button>
                                <button
                                    type="button"
                                    className="bulk-action-btn revoke-btn"
                                    onClick={handleRevokeAll}
                                    title={translations.revokeall}
                                >
                                    <RemoveDoneIcon className="btn-icon" />
                                    <span>{translations.revokeall}</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Permissions Matrix Table */}
                <div className="permission-table-wrapper">
                    {filteredPages.length > 0 ? (
                        <div className="tablediv">
                            <table className="permission-table">
                                <thead>
                                    <tr>
                                        <th className="th-page">{translations.pages}</th>
                                        <th className="th-category">{translations.category}</th>
                                        <th className="th-action text-center">{translations.view}</th>
                                        <th className="th-action text-center">{translations.add}</th>
                                        <th className="th-action text-center">{translations.edit}</th>
                                        <th className="th-action text-center">{translations.delete}</th>
                                        <th className="th-action text-center">{translations.exportdata}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredPages.map((page) => {
                                        const IconComponent = page.icon;
                                        const rowPerms = permissionsState[page.id] || {};
                                        const hasView = Boolean(rowPerms.view);
                                        const hasAdd = Boolean(rowPerms.add);
                                        const hasEdit = Boolean(rowPerms.edit);
                                        const hasDelete = Boolean(rowPerms.delete);
                                        const hasExport = Boolean(rowPerms.export);

                                        return (
                                            <tr key={page.id} className="permission-row">
                                                <td className="td-page">
                                                    <div className="page-cell">
                                                        <div className="page-icon-wrapper">
                                                            <IconComponent className="page-icon" />
                                                        </div>
                                                        <span className="page-title">{page.name}</span>
                                                        <button
                                                            type="button"
                                                            className={`row-toggle-pill ${isRowAllChecked(page) ? 'all-on' : 'some-off'}`}
                                                            onClick={() => handleRowToggle(page)}
                                                            title={translations.toggleallpagepermissions}
                                                        >
                                                            {isRowAllChecked(page) ? (
                                                                <CheckCircleIcon className="pill-check-icon" />
                                                            ) : (
                                                                <span className="pill-dot-icon">●</span>
                                                            )}
                                                        </button>
                                                    </div>
                                                </td>
                                                <td className="td-category">
                                                    <span className="category-badge">{page.category}</span>
                                                </td>

                                                {/* Interactive Checkbox Cells */}
                                                <td className="td-action text-center">
                                                    {!page.hiddenActions?.includes('view') ? (
                                                        <Checkbox
                                                            size="medium"
                                                            checked={hasView}
                                                            disabled={!canEdit('employee')}
                                                            onChange={(e) => handlePermissionChange(page.id, 'view', e.target.checked)}
                                                            className={`perm-cell-checkbox ${hasView ? 'perm-checked' : 'perm-unchecked'}`}
                                                        />
                                                    ) : (
                                                        <span className="perm-disabled-dash">—</span>
                                                    )}
                                                </td>
                                                <td className="td-action text-center">
                                                    {!page.hiddenActions?.includes('add') ? (
                                                        <Checkbox
                                                            size="medium"
                                                            checked={hasAdd}
                                                            disabled={!canEdit('employee')}
                                                            onChange={(e) => handlePermissionChange(page.id, 'add', e.target.checked)}
                                                            className={`perm-cell-checkbox ${hasAdd ? 'perm-checked' : 'perm-unchecked'}`}
                                                        />
                                                    ) : (
                                                        <span className="perm-disabled-dash">—</span>
                                                    )}
                                                </td>
                                                <td className="td-action text-center">
                                                    {!page.hiddenActions?.includes('edit') ? (
                                                        <Checkbox
                                                            size="medium"
                                                            checked={hasEdit}
                                                            disabled={!canEdit('employee')}
                                                            onChange={(e) => handlePermissionChange(page.id, 'edit', e.target.checked)}
                                                            className={`perm-cell-checkbox ${hasEdit ? 'perm-checked' : 'perm-unchecked'}`}
                                                        />
                                                    ) : (
                                                        <span className="perm-disabled-dash">—</span>
                                                    )}
                                                </td>
                                                <td className="td-action text-center">
                                                    {!page.hiddenActions?.includes('delete') ? (
                                                        <Checkbox
                                                            size="medium"
                                                            checked={hasDelete}
                                                            disabled={!canEdit('employee')}
                                                            onChange={(e) => handlePermissionChange(page.id, 'delete', e.target.checked)}
                                                            className={`perm-cell-checkbox ${hasDelete ? 'perm-checked' : 'perm-unchecked'}`}
                                                        />
                                                    ) : (
                                                        <span className="perm-disabled-dash">—</span>
                                                    )}
                                                </td>
                                                <td className="td-action text-center">
                                                    {!page.hiddenActions?.includes('export') ? (
                                                        <Checkbox
                                                            size="medium"
                                                            checked={hasExport}
                                                            disabled={!canEdit('employee')}
                                                            onChange={(e) => handlePermissionChange(page.id, 'export', e.target.checked)}
                                                            className={`perm-cell-checkbox ${hasExport ? 'perm-checked' : 'perm-unchecked'}`}
                                                        />
                                                    ) : (
                                                        <span className="perm-disabled-dash">—</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="no-data-message">
                            <p>{translations.norecordfound}</p>
                        </div>
                    )}
                </div>
            </div>
        </>);
};

export default PermissionTab;