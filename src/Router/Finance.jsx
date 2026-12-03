import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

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
                <Route path="/" element={<IncomeExpenses />} />
                <Route path="IncomeExpenses" element={<IncomeExpenses />} />
                <Route path="AddIncomeExpense" element={<AddIncomeExpense />} />
                <Route path="EditIncomeExpense/:id" element={<EditIncomeExpense />} />

                <Route path="Categories" element={<Categories />} />
                <Route path="AddCategory" element={<AddCategory />} />
                <Route path="EditCategory/:id" element={<EditCategory />} />
                <Route path="GatewayTransactions" element={<GatewayTransactionsReport />} />

                <Route path="SupplierStatement" element={<SupplierSpendDetail />} />
                <Route path="SupplierStatement/:id" element={<SupplierSpendDetail />} />

                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default FinanceRouter;