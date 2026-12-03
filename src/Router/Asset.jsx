import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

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
                <Route path="/" element={<Assets />} />
                <Route path="Assets" element={<Assets />} />
                <Route path="AddAsset" element={<AddAsset />} />
                <Route path="EditAsset/:id" element={<EditAsset />} />
                <Route path="AssetOverview/:id" element={<AssetOverview />} />

                <Route path="Categories" element={<AssetCategories />} />
                <Route path="AddCategory" element={<AddCategory />} />
                <Route path="EditCategory/:id" element={<EditCategory />} />

                <Route path="Maintenance" element={<AssetMaintenance />} />
                <Route path="AddMaintenance" element={<AddMaintenanceLog />} />

                <Route path="Transfers" element={<AssetTransfers />} />
                <Route path="AddTransfer" element={<AddTransfer />} />

                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default AssetRouter;
