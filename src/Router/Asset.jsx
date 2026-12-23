import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import ModuleGuard from "../Middleware/ModuleGuard";

const Assets = lazy(() => import("../Pages/Asset/Assets"));
const AddAsset = lazy(() => import("../Components/Asset/AssetList/AddAsset"));
const EditAsset = lazy(() => import("../Components/Asset/AssetList/EditAsset"));
const AssetOverview = lazy(() => import("../Components/Asset/AssetList/AssetOverview"));
const AssetCategories = lazy(() => import("../Pages/Asset/AssetCategories"));
const AddCategory = lazy(() => import("../Components/Asset/Category/AddCategory"));
const EditCategory = lazy(() => import("../Components/Asset/Category/EditCategory"));
const AssetMaintenance = lazy(() => import("../Pages/Asset/AssetMaintenance"));
const AddMaintenanceLog = lazy(() => import("../Components/Asset/Maintenance/AddMaintenanceLog"));
const AssetTransfers = lazy(() => import("../Pages/Asset/AssetTransfers"));
const AddTransfer = lazy(() => import("../Components/Asset/Transfers/AddTransfer"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const AssetRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="/" element={<ModuleGuard module="assetmanagement"><Assets /></ModuleGuard>} />
                <Route path="Assets" element={<ModuleGuard module="assetmanagement"><Assets /></ModuleGuard>} />
                <Route path="AddAsset" element={<ModuleGuard module="assetmanagement"><AddAsset /></ModuleGuard>} />
                <Route path="EditAsset/:id" element={<ModuleGuard module="assetmanagement"><EditAsset /></ModuleGuard>} />
                <Route path="AssetOverview/:id" element={<ModuleGuard module="assetmanagement"><AssetOverview /></ModuleGuard>} />

                <Route path="Categories" element={<ModuleGuard module="assetmanagement"><AssetCategories /></ModuleGuard>} />
                <Route path="AddCategory" element={<ModuleGuard module="assetmanagement"><AddCategory /></ModuleGuard>} />
                <Route path="EditCategory/:id" element={<ModuleGuard module="assetmanagement"><EditCategory /></ModuleGuard>} />

                <Route path="Maintenance" element={<ModuleGuard module="assetmanagement"><AssetMaintenance /></ModuleGuard>} />
                <Route path="AddMaintenance" element={<ModuleGuard module="assetmanagement"><AddMaintenanceLog /></ModuleGuard>} />

                <Route path="Transfers" element={<ModuleGuard module="assetmanagement"><AssetTransfers /></ModuleGuard>} />
                <Route path="AddTransfer" element={<ModuleGuard module="assetmanagement"><AddTransfer /></ModuleGuard>} />

                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default AssetRouter;
