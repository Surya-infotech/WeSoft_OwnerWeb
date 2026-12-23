import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import ModuleGuard from "../Middleware/ModuleGuard";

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
const StockCounts = lazy(() => import("../Pages/Inventory/StockCounts"));
const StockCountSession = lazy(() => import("../Components/Inventory/StockCounts/StockCountSession"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const InventoryRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="/" element={<ModuleGuard module="inventory"><Dashboard /></ModuleGuard>} />
                <Route path="Dashboard" element={<ModuleGuard module="inventory"><Dashboard /></ModuleGuard>} />

                <Route path="Categories" element={<ModuleGuard module="inventory"><Categories /></ModuleGuard>} />
                <Route path="AddCategory" element={<ModuleGuard module="inventory"><AddCategory /></ModuleGuard>} />
                <Route path="EditCategory/:id" element={<ModuleGuard module="inventory"><EditCategory /></ModuleGuard>} />

                <Route path="Units" element={<ModuleGuard module="inventory"><Units /></ModuleGuard>} />
                <Route path="AddUnit" element={<ModuleGuard module="inventory"><AddUnit /></ModuleGuard>} />
                <Route path="EditUnit/:id" element={<ModuleGuard module="inventory"><EditUnit /></ModuleGuard>} />

                <Route path="Suppliers" element={<ModuleGuard module="inventory"><Suppliers /></ModuleGuard>} />
                <Route path="AddSupplier" element={<ModuleGuard module="inventory"><AddSupplier /></ModuleGuard>} />
                <Route path="EditSupplier/:id" element={<ModuleGuard module="inventory"><EditSupplier /></ModuleGuard>} />

                <Route path="Ingredients" element={<ModuleGuard module="inventory"><Ingredients /></ModuleGuard>} />
                <Route path="AddIngredient" element={<ModuleGuard module="inventory"><AddIngredient /></ModuleGuard>} />
                <Route path="EditIngredient/:id" element={<ModuleGuard module="inventory"><EditIngredient /></ModuleGuard>} />

                <Route path="Recipes" element={<ModuleGuard module="inventory"><Recipes /></ModuleGuard>} />
                <Route path="AddRecipe" element={<ModuleGuard module="inventory"><AddRecipe /></ModuleGuard>} />
                <Route path="EditRecipe/:id" element={<ModuleGuard module="inventory"><EditRecipe /></ModuleGuard>} />

                <Route path="Purchases" element={<ModuleGuard module="inventory"><Purchases /></ModuleGuard>} />
                <Route path="AddPurchase" element={<ModuleGuard module="inventory"><AddPurchase /></ModuleGuard>} />
                <Route path="EditPurchase/:id" element={<ModuleGuard module="inventory"><EditPurchase /></ModuleGuard>} />
                <Route path="PurchaseDetail/:id" element={<ModuleGuard module="inventory"><PurchaseDetail /></ModuleGuard>} />

                <Route path="Transfers" element={<ModuleGuard module="inventory"><Transfers /></ModuleGuard>} />
                <Route path="AddTransfer" element={<ModuleGuard module="inventory"><AddTransfer /></ModuleGuard>} />
                <Route path="TransferDetail/:id" element={<ModuleGuard module="inventory"><TransferDetail /></ModuleGuard>} />

                <Route path="Adjustments" element={<ModuleGuard module="inventory"><Adjustments /></ModuleGuard>} />
                <Route path="AddAdjustment" element={<ModuleGuard module="inventory"><AddAdjustment /></ModuleGuard>} />

                <Route path="StockCounts" element={<ModuleGuard module="inventory"><StockCounts /></ModuleGuard>} />
                <Route path="StockCounts/:id" element={<ModuleGuard module="inventory"><StockCountSession /></ModuleGuard>} />

                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default InventoryRouter;