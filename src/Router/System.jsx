import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const PlanList = lazy(() => import("../Components/Subscription/PlanList"));
const PurchasePlan = lazy(() => import("../Components/Subscription/PurchasePlan"));
const SubscriptionDetail = lazy(() => import("../Components/Subscription/SubscriptionDetail"));
const AddFiscalYear = lazy(() => import("../Components/System/Setting/AddFiscalYear"));
const EditFiscalYear = lazy(() => import("../Components/System/Setting/EditFiscalYear"));
const AddHelpCenter = lazy(() => import("../Components/System/HelpCenter/AddHelpCenter"));
const HelpCenterDetail = lazy(() => import("../Components/System/HelpCenter/HelpCenterDetail"));
const AddTax = lazy(() => import("../Components/System/Tax/AddTax"));
const EditTax = lazy(() => import("../Components/System/Tax/EditTax"));
const AddPolicy = lazy(() => import("../Components/System/Policy/AddPolicy"));
const EditPolicy = lazy(() => import("../Components/System/Policy/EditPolicy"));
const ChangePassword = lazy(() => import("../Pages/General/ChangePassword"));
const Profile = lazy(() => import("../Pages/General/Profile"));
const LoginActivity = lazy(() => import("../Pages/General/LoginActivity"));
const Referral = lazy(() => import("../Pages/Subscription/Referral"));
const Subscription = lazy(() => import("../Pages/Subscription/Subscription"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));
const HelpCenter = lazy(() => import("../Pages/System/HelpCenter"));
const Setting = lazy(() => import("../Pages/System/Setting"));
const Tax = lazy(() => import("../Pages/System/Tax"));
const Policy = lazy(() => import("../Pages/System/Policy"));
const Notification = lazy(() => import("../Pages/System/Notification"));

const SystemRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Setting/AddFiscalYear" element={<AddFiscalYear />} />
                <Route path="Setting/EditFiscalYear/:id" element={<EditFiscalYear />} />
                <Route path="HelpCenter" element={<HelpCenter />} />
                <Route path="AddHelpCenter" element={<AddHelpCenter />} />
                <Route path="HelpCenterDetail/:id" element={<HelpCenterDetail />} />
                <Route path="Setting" element={<Setting />} />
                <Route path="Profile" element={<Profile />} />
                <Route path="ChangePassword" element={<ChangePassword />} />
                <Route path="LoginActivity" element={<LoginActivity />} />
                <Route path="Referral" element={<Referral />} />
                <Route path="Taxes" element={<Tax />} />
                <Route path="AddTax" element={<AddTax />} />
                <Route path="EditTax/:id" element={<EditTax />} />
                <Route path="Subscription" element={<Subscription />} />
                <Route path="PlanList" element={<PlanList />} />
                <Route path="PurchasePlan/:planId" element={<PurchasePlan />} />
                <Route path="SubscriptionDetail/:id" element={<SubscriptionDetail />} />
                <Route path="Policy" element={<Policy />} />
                <Route path="AddPolicy" element={<AddPolicy />} />
                <Route path="EditPolicy/:id" element={<EditPolicy />} />
                <Route path="Notification" element={<Notification />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default SystemRouter;