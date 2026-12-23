import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import ModuleGuard from "../Middleware/ModuleGuard";

const IncomeExpenses = lazy(() => import("../Pages/Finance/IncomeExpenses"));
const AddIncomeExpense = lazy(() => import("../Components/Finance/IncomeExpenses/AddIncomeExpense"));
const EditIncomeExpense = lazy(() => import("../Components/Finance/IncomeExpenses/EditIncomeExpense"));
const Categories = lazy(() => import("../Pages/Finance/Categories"));
const AddCategory = lazy(() => import("../Components/Finance/Category/AddCategory"));
const EditCategory = lazy(() => import("../Components/Finance/Category/EditCategory"));
const GatewayTransactionsReport = lazy(() => import("../Pages/Report/Sales/GatewayTransactionsReport"));
const SupplierSpendDetail = lazy(() => import("../Pages/Report/Sales/SupplierSpendDetail"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const FinanceRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="/" element={<ModuleGuard module="finance"><IncomeExpenses /></ModuleGuard>} />
                <Route path="IncomeExpenses" element={<ModuleGuard module="finance"><IncomeExpenses /></ModuleGuard>} />
                <Route path="AddIncomeExpense" element={<ModuleGuard module="finance"><AddIncomeExpense /></ModuleGuard>} />
                <Route path="EditIncomeExpense/:id" element={<ModuleGuard module="finance"><EditIncomeExpense /></ModuleGuard>} />

                <Route path="Categories" element={<ModuleGuard module="finance"><Categories /></ModuleGuard>} />
                <Route path="AddCategory" element={<ModuleGuard module="finance"><AddCategory /></ModuleGuard>} />
                <Route path="EditCategory/:id" element={<ModuleGuard module="finance"><EditCategory /></ModuleGuard>} />
                <Route path="GatewayTransactions" element={<GatewayTransactionsReport />} />

                <Route path="SupplierStatement" element={<ModuleGuard module="inventory"><SupplierSpendDetail /></ModuleGuard>} />
                <Route path="SupplierStatement/:id" element={<ModuleGuard module="inventory"><SupplierSpendDetail /></ModuleGuard>} />

                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default FinanceRouter;