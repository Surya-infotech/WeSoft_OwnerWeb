import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const Business = lazy(() => import("../Pages/Main/Business"));
const AddBusiness = lazy(() => import("../Components/Main/Business/AddBusiness"));
const EditBusiness = lazy(() => import("../Components/Main/Business/EditBusiness"));
const BusinessOverview = lazy(() => import("../Components/Main/Business/BusinessOverview"));
const Branch = lazy(() => import("../Pages/Main/Branch"));
const AddBranch = lazy(() => import("../Components/Main/Branch/AddBranch"));
const EditBranch = lazy(() => import("../Components/Main/Branch/EditBranch"));
const BranchOverview = lazy(() => import("../Components/Main/Branch/BranchOverview"));
const Employee = lazy(() => import("../Pages/Main/Employee"));
const AddEmployee = lazy(() => import("../Components/Main/Employee/AddEmployee"));
const EditEmployee = lazy(() => import("../Components/Main/Employee/EditEmployee"));
const EmployeeOverview = lazy(() => import("../Components/Main/Employee/EmployeeOverview"));
const Customer = lazy(() => import("../Pages/Main/Customer"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const MainRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Business" element={<Business />} />
                <Route path="AddBusiness" element={<AddBusiness />} />
                <Route path="EditBusiness/:id" element={<EditBusiness />} />
                <Route path="BusinessOverview/:id" element={<BusinessOverview />} />
                <Route path="Branches" element={<Branch />} />
                <Route path="AddBranch" element={<AddBranch />} />
                <Route path="EditBranch/:id" element={<EditBranch />} />
                <Route path="BranchOverview/:id" element={<BranchOverview />} />
                <Route path="Employee" element={<Employee />} />
                <Route path="AddEmployee" element={<AddEmployee />} />
                <Route path="EditEmployee/:id" element={<EditEmployee />} />
                <Route path="EmployeeOverview/:id" element={<EmployeeOverview />} />
                <Route path="Customer" element={<Customer />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default MainRouter;