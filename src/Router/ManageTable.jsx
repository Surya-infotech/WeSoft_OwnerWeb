import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const Table = lazy(() => import("../Pages/ManageTables/Table"));
const Area = lazy(() => import("../Pages/ManageTables/Area"));
const AddArea = lazy(() => import("../Components/ManageTables/Area/AddArea"));
const EditArea = lazy(() => import("../Components/ManageTables/Area/EditArea"));
const AddTable = lazy(() => import("../Components/ManageTables/Table/AddTable"));
const EditTable = lazy(() => import("../Components/ManageTables/Table/EditTable"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const ManageTableRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Tables" element={<Table />} />
                <Route path="Areas" element={<Area />} />
                <Route path="AddArea" element={<AddArea />} />
                <Route path="EditArea/:id" element={<EditArea />} />
                <Route path="AddTable" element={<AddTable />} />
                <Route path="EditTable/:id" element={<EditTable />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default ManageTableRouter;