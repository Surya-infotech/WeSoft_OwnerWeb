import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const Dashboard = lazy(() => import("../Pages/Inventory/Dashboard"));
const Units = lazy(() => import("../Pages/Inventory/Units"));
const AddUnit = lazy(() => import("../Components/Inventory/Units/AddUnit"));
const EditUnit = lazy(() => import("../Components/Inventory/Units/EditUnit"));
const Categories = lazy(() => import("../Pages/Inventory/Categories"));
const AddCategory = lazy(() => import("../Components/Inventory/Category/AddCategory"));
const EditCategory = lazy(() => import("../Components/Inventory/Category/EditCategory"));
const Suppliers = lazy(() => import("../Pages/Inventory/Suppliers"));
const AddSupplier = lazy(() => import("../Components/Inventory/Suppliers/AddSupplier"));
const EditSupplier = lazy(() => import("../Components/Inventory/Suppliers/EditSupplier"));
const Ingredients = lazy(() => import("../Pages/Inventory/Ingredients"));
const AddIngredient = lazy(() => import("../Components/Inventory/Ingredients/AddIngredient"));
const EditIngredient = lazy(() => import("../Components/Inventory/Ingredients/EditIngredient"));
const Recipes = lazy(() => import("../Pages/Inventory/Recipes"));
const AddRecipe = lazy(() => import("../Components/Inventory/Recipes/AddRecipe"));
const EditRecipe = lazy(() => import("../Components/Inventory/Recipes/EditRecipe"));
const Purchases = lazy(() => import("../Pages/Inventory/Purchases"));
const AddPurchase = lazy(() => import("../Components/Inventory/Purchases/AddPurchase"));
const EditPurchase = lazy(() => import("../Components/Inventory/Purchases/EditPurchase"));
const PurchaseDetail = lazy(() => import("../Components/Inventory/Purchases/PurchaseDetail"));
const Transfers = lazy(() => import("../Pages/Inventory/Transfers"));
const AddTransfer = lazy(() => import("../Components/Inventory/Transfers/AddTransfer"));
const TransferDetail = lazy(() => import("../Components/Inventory/Transfers/TransferDetail"));
const Adjustments = lazy(() => import("../Pages/Inventory/Adjustments"));
const AddAdjustment = lazy(() => import("../Components/Inventory/Adjustments/AddAdjustment"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const InventoryRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="Dashboard" element={<Dashboard />} />

                <Route path="Categories" element={<Categories />} />
                <Route path="AddCategory" element={<AddCategory />} />
                <Route path="EditCategory/:id" element={<EditCategory />} />

                <Route path="Units" element={<Units />} />
                <Route path="AddUnit" element={<AddUnit />} />
                <Route path="EditUnit/:id" element={<EditUnit />} />

                <Route path="Suppliers" element={<Suppliers />} />
                <Route path="AddSupplier" element={<AddSupplier />} />
                <Route path="EditSupplier/:id" element={<EditSupplier />} />

                <Route path="Ingredients" element={<Ingredients />} />
                <Route path="AddIngredient" element={<AddIngredient />} />
                <Route path="EditIngredient/:id" element={<EditIngredient />} />

                <Route path="Recipes" element={<Recipes />} />
                <Route path="AddRecipe" element={<AddRecipe />} />
                <Route path="EditRecipe/:id" element={<EditRecipe />} />

                <Route path="Purchases" element={<Purchases />} />
                <Route path="AddPurchase" element={<AddPurchase />} />
                <Route path="EditPurchase/:id" element={<EditPurchase />} />
                <Route path="PurchaseDetail/:id" element={<PurchaseDetail />} />

                <Route path="Transfers" element={<Transfers />} />
                <Route path="AddTransfer" element={<AddTransfer />} />
                <Route path="TransferDetail/:id" element={<TransferDetail />} />

                <Route path="Adjustments" element={<Adjustments />} />
                <Route path="AddAdjustment" element={<AddAdjustment />} />

                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default InventoryRouter;