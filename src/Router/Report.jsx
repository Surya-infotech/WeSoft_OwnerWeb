import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const BranchReport = lazy(() => import("../Pages/Report/Sales/Branch"));
const DatewiseReport = lazy(() => import("../Pages/Report/Sales/Datewise"));
const Itemwise = lazy(() => import("../Pages/Report/Menu/Itemwise"));
const Categorywise = lazy(() => import("../Pages/Report/Menu/Categorywise"));
const Revenue = lazy(() => import("../Pages/Report/Sales/Revenue"));
const Review = lazy(() => import("../Pages/Report/Dining/Review"));
const Taxwise = lazy(() => import("../Pages/Report/Sales/Taxwise"));
const PaymentMode = lazy(() => import("../Pages/Report/Sales/PaymentMode"));
const GatewayTransactionsReport = lazy(() => import("../Pages/Report/Sales/GatewayTransactionsReport"));
const OrderTypeWise = lazy(() => import("../Pages/Report/Dining/OrderTypeWise"));
const Hourly = lazy(() => import("../Pages/Report/Menu/Hourly"));
const DayClose = lazy(() => import("../Pages/Report/Sales/DayClose"));
const RegisterShiftReport = lazy(() => import("../Pages/Report/Sales/RegisterShiftReport"));
const AdditionalCharges = lazy(() => import("../Pages/Report/Sales/AdditionalCharges"));
const TableUtilization = lazy(() => import("../Pages/Report/Dining/TableUtilization"));
const MenuEngineering = lazy(() => import("../Pages/Report/Menu/MenuEngineering"));
const CustomerFrequency = lazy(() => import("../Pages/Report/Dining/CustomerFrequency"));
const WastageLoss = lazy(() => import("../Pages/Report/Menu/WastageLoss"));
const ProfitAndLoss = lazy(() => import("../Pages/Report/Sales/ProfitAndLoss"));
const StaffPerformance = lazy(() => import("../Pages/Report/Dining/StaffPerformance"));
const KitchenSpeed = lazy(() => import("../Pages/Report/Menu/KitchenSpeed"));
const ExpenseAndIncome = lazy(() => import("../Pages/Report/Sales/ExpenseAndIncome"));
const StockBalance = lazy(() => import("../Pages/Report/Inventory/StockBalance"));
const StockLedger = lazy(() => import("../Pages/Report/Inventory/StockLedger"));
const AssetValuation = lazy(() => import("../Pages/Report/Asset/AssetValuation"));
const AssetMaintenanceReport = lazy(() => import("../Pages/Report/Asset/AssetMaintenanceReport"));
const AssetTransferReport = lazy(() => import("../Pages/Report/Asset/AssetTransferReport"));
const APAgingReport = lazy(() => import("../Pages/Report/Sales/APAgingReport"));
const SupplierSpendReport = lazy(() => import("../Pages/Report/Sales/SupplierSpendReport"));
const SupplierSpendDetail = lazy(() => import("../Pages/Report/Sales/SupplierSpendDetail"));
const LowStockReport = lazy(() => import("../Pages/Report/Inventory/LowStockReport"));
const FoodCostVarianceReport = lazy(() => import("../Pages/Report/Menu/FoodCostVarianceReport"));
const OrderCancellationReport = lazy(() => import("../Pages/Report/Sales/OrderCancellationReport"));
const CouponUsageReport = lazy(() => import("../Pages/Report/Sales/CouponUsageReport"));
const MembershipReport = lazy(() => import("../Pages/Report/Sales/MembershipReport"));
const DriverPerformanceReport = lazy(() => import("../Pages/Report/Dining/DriverPerformanceReport"));
const ReservationAnalyticsReport = lazy(() => import("../Pages/Report/Dining/ReservationAnalyticsReport"));
const FinanceReport = lazy(() => import("../Pages/Report/Finance/FinanceReport"));
const ReportHub = lazy(() => import("../Pages/Report/ReportHub"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const ReportRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route index element={<ReportHub />} />
                <Route path="Hub" element={<ReportHub />} />
                <Route path="RevenueReport" element={<Revenue />} />
                <Route path="BranchWiseReport" element={<BranchReport />} />
                <Route path="DateWiseReport" element={<DatewiseReport />} />
                <Route path="ItemWiseReport" element={<Itemwise />} />
                <Route path="CategoryWiseReport" element={<Categorywise />} />
                <Route path="TaxWiseReport" element={<Taxwise />} />
                <Route path="PaymentModeReport" element={<PaymentMode />} />
                <Route path="GatewayTransactionsReport" element={<GatewayTransactionsReport />} />
                <Route path="OrderTypeWiseReport" element={<OrderTypeWise />} />
                <Route path="HourlyReport" element={<Hourly />} />
                <Route path="Review" element={<Review />} />
                <Route path="DayCloseReport" element={<DayClose />} />
                <Route path="RegisterShiftReport" element={<RegisterShiftReport />} />
                <Route path="AdditionalChargesReport" element={<AdditionalCharges />} />
                <Route path="TableUtilizationReport" element={<TableUtilization />} />
                <Route path="MenuEngineeringReport" element={<MenuEngineering />} />
                <Route path="CustomerFrequencyReport" element={<CustomerFrequency />} />
                <Route path="CustomerRetentionReport" element={<CustomerFrequency />} />
                <Route path="OrderCancellationReport" element={<OrderCancellationReport />} />
                <Route path="CouponUsageReport" element={<CouponUsageReport />} />
                <Route path="MembershipReport" element={<MembershipReport />} />
                <Route path="DriverPerformanceReport" element={<DriverPerformanceReport />} />
                <Route path="ReservationAnalyticsReport" element={<ReservationAnalyticsReport />} />
                <Route path="WastageReport" element={<WastageLoss />} />
                <Route path="ProfitAndLossReport" element={<ProfitAndLoss />} />
                <Route path="StaffPerformanceReport" element={<StaffPerformance />} />
                <Route path="KitchenSpeedReport" element={<KitchenSpeed />} />
                <Route path="ExpenseAndIncomeReport" element={<ExpenseAndIncome />} />
                <Route path="FinanceReport" element={<FinanceReport />} />
                <Route path="StockBalanceReport" element={<StockBalance />} />
                <Route path="StockLedgerReport" element={<StockLedger />} />
                <Route path="AssetValuationReport" element={<AssetValuation />} />
                <Route path="AssetMaintenanceReport" element={<AssetMaintenanceReport />} />
                <Route path="AssetTransferReport" element={<AssetTransferReport />} />
                <Route path="APAgingReport" element={<APAgingReport />} />
                <Route path="SupplierSpendReport" element={<SupplierSpendReport />} />
                <Route path="SupplierSpendDetail/:id" element={<SupplierSpendDetail />} />
                <Route path="SupplierSpendDetail" element={<SupplierSpendDetail />} />
                <Route path="SupplierStatement/:id" element={<SupplierSpendDetail />} />
                <Route path="SupplierStatement" element={<SupplierSpendDetail />} />
                <Route path="LowStockReport" element={<LowStockReport />} />
                <Route path="FoodCostVarianceReport" element={<FoodCostVarianceReport />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default ReportRouter;