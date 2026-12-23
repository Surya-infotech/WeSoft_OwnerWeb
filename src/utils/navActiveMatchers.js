/**
 * Path prefixes that should mark a sidebar NavLink active (list + add/edit/detail routes).
 * Keys match OwnerNavbar `to` paths.
 */
const NAV_ACTIVE_PREFIXES = {
    '/Home/Dashboard': [
        '/Home/Dashboard'
    ],
    '/Home/POS': [
        '/Home/POS'
    ],
    '/Home/KOT': [
        '/Home/KOT'
    ],
    '/Home/Order': [
        '/Home/Order',
        '/Home/OrderDetail'
    ],
    '/Home/TableReservation': [
        '/Home/TableReservation',
        '/Home/TableReservationDetails'
    ],
    '/Home/TableOrders': [
        '/Home/TableOrders'
    ],
    '/Management/Business': [
        '/Management/Business',
        '/Management/AddBusiness',
        '/Management/EditBusiness',
        '/Management/BusinessOverview',
    ],
    '/Management/Branches': [
        '/Management/Branches',
        '/Management/AddBranch',
        '/Management/EditBranch',
        '/Management/BranchOverview',
    ],
    '/HRMS/Employee': [
        '/HRMS/Employee',
        '/HRMS/AddEmployee',
        '/HRMS/EditEmployee',
        '/HRMS/EmployeeOverview',
    ],
    '/HRMS/Attendance': [
        '/HRMS/Attendance',
    ],
    '/HRMS/Shifts': [
        '/HRMS/Shifts',
    ],
    '/HRMS/ShiftTemplates': [
        '/HRMS/ShiftTemplates',
        '/HRMS/AddShiftTemplate',
        '/HRMS/EditShiftTemplate',
    ],
    '/HRMS/Payroll': [
        '/HRMS/Payroll',
    ],
    '/Management/Customer': [
        '/Management/Customer'
    ],
    '/Menu/Item': [
        '/Menu/Item',
        '/Menu/AddItem',
        '/Menu/EditItem'
    ],
    '/Menu/DealsBundles': [
        '/Menu/DealsBundles',
        '/Menu/AddDealsBundles',
        '/Menu/EditDealsBundles'
    ],
    '/Menu/Menus': [
        '/Menu/Menus',
        '/Menu/AddMenu',
        '/Menu/EditMenu'
    ],
    '/Menu/ItemCategory': [
        '/Menu/ItemCategory',
        '/Menu/AddItemCategory',
        '/Menu/EditItemCategory'
    ],
    '/Menu/AddOns': [
        '/Menu/AddOns',
        '/Menu/AddAddon',
        '/Menu/EditAddon'
    ],
    '/ManageTables/Areas': [
        '/ManageTables/Areas',
        '/ManageTables/AddArea',
        '/ManageTables/EditArea'
    ],
    '/ManageTables/Tables': [
        '/ManageTables/Tables',
        '/ManageTables/AddTable',
        '/ManageTables/EditTable'
    ],
    '/Report': [
        '/Report'
    ],
    '/Inventory/Dashboard': [
        '/Inventory/Dashboard'
    ],
    '/Inventory/Ingredients': [
        '/Inventory/Ingredients',
        '/Inventory/AddIngredient',
        '/Inventory/EditIngredient',
    ],
    '/Inventory/Recipes': [
        '/Inventory/Recipes',
        '/Inventory/AddRecipe',
        '/Inventory/EditRecipe'
    ],
    '/Inventory/Purchases': [
        '/Inventory/Purchases',
        '/Inventory/AddPurchase',
        '/Inventory/EditPurchase',
        '/Inventory/PurchaseDetail',
    ],
    '/Inventory/Transfers': [
        '/Inventory/Transfers',
        '/Inventory/AddTransfer',
        '/Inventory/TransferDetail',
    ],
    '/Inventory/Adjustments': [
        '/Inventory/Adjustments',
        '/Inventory/AddAdjustment',
    ],
    '/Inventory/StockCounts': [
        '/Inventory/StockCounts',
    ],
    '/Inventory/Suppliers': [
        '/Inventory/Suppliers',
        '/Inventory/AddSupplier',
        '/Inventory/EditSupplier',
    ],
    '/Inventory/Units': [
        '/Inventory/Units',
        '/Inventory/AddUnit',
        '/Inventory/EditUnit',
    ],
    '/Inventory/Categories': [
        '/Inventory/Categories',
        '/Inventory/AddCategory',
        '/Inventory/EditCategory',
    ],
    '/Finance/IncomeExpenses': [
        '/Finance/IncomeExpenses',
        '/Finance/AddIncomeExpense',
        '/Finance/EditIncomeExpense',
    ],
    '/Finance/Categories': [
        '/Finance/Categories',
        '/Finance/AddCategory',
        '/Finance/EditCategory'
    ],
    '/Finance/GatewayTransactions': [
        '/Finance/GatewayTransactions',
        '/Report/GatewayTransactionsReport',
    ],
    '/Asset/Assets': [
        '/Asset/Assets',
        '/Asset/AddAsset',
        '/Asset/EditAsset',
        '/Asset/AssetOverview'
    ],
    '/Asset/Categories': [
        '/Asset/Categories',
        '/Asset/AddCategory',
        '/Asset/EditCategory'
    ],
    '/Asset/Maintenance': [
        '/Asset/Maintenance',
        '/Asset/AddMaintenance'
    ],
    '/Asset/Transfers': [
        '/Asset/Transfers',
        '/Asset/AddTransfer'
    ],
    '/System/HelpCenter': [
        '/System/HelpCenter',
        '/System/AddHelpCenter',
        '/System/HelpCenterDetail',
    ],
    '/System/Subscription': [
        '/System/Subscription',
        '/System/PlanList',
        '/System/PurchasePlan',
        '/System/SubscriptionDetail',
    ],
    '/System/Referral': [
        '/System/Referral'
    ],
    '/Marketing/Subscribers': [
        '/Marketing/Subscribers'
    ],
    '/Marketing/Banners': [
        '/Marketing/Banners',
        '/Marketing/AddBanner',
        '/Marketing/EditBanner',
    ],
    '/Marketing/Coupons': [
        '/Marketing/Coupons',
        '/Marketing/AddCoupon',
        '/Marketing/EditCoupon',
    ],
    '/Marketing/Membership': [
        '/Marketing/Membership',
        '/Marketing/AddMembershipPlan',
        '/Marketing/EditMembershipPlan',
    ],
    '/Marketing/Rewards': [
        '/Marketing/Rewards',
    ],
    '/Marketing/GiftCards': [
        '/Marketing/GiftCards',
        '/Marketing/GiftCardLedger',
    ],
    '/Marketing/Cashback': [
        '/Marketing/Cashback',
        '/Marketing/WalletLedger',
    ],
    '/System/Setting': [
        '/System/Setting',
        '/System/Setting/AddFiscalYear',
        '/System/Setting/EditFiscalYear',
        '/System/Policy',
        '/System/AddPolicy',
        '/System/EditPolicy',
        '/System/Taxes',
        '/System/AddTax',
        '/System/EditTax',
    ],
};

const matchesPrefix = (pathname, prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/**
 * @param {string} navPath - OwnerNavbar NavLink `to` value
 * @param {string} pathname - current location.pathname
 */
export function isOwnerNavLinkActive(navPath, pathname) {
    const prefixes = NAV_ACTIVE_PREFIXES[navPath];
    if (prefixes) {
        return prefixes.some((prefix) => matchesPrefix(pathname, prefix));
    }
    return matchesPrefix(pathname, navPath);
}