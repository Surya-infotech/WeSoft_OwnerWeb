import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const Banner = lazy(() => import("../Pages/Marketing/Banner"));
const AddBanner = lazy(() => import("../Components/Marketing/Banner/AddBanner"));
const EditBanner = lazy(() => import("../Components/Marketing/Banner/EditBanner"));
const Coupon = lazy(() => import("../Pages/Marketing/Coupon"));
const AddCoupon = lazy(() => import("../Components/Marketing/Coupon/AddCoupon"));
const EditCoupon = lazy(() => import("../Components/Marketing/Coupon/EditCoupon"));
const Membership = lazy(() => import("../Pages/Marketing/Membership"));
const AddMembershipPlan = lazy(() => import("../Components/Marketing/Membership/AddMembershipPlan"));
const EditMembershipPlan = lazy(() => import("../Components/Marketing/Membership/EditMembershipPlan"));
const Subscribers = lazy(() => import("../Pages/Marketing/Subscribers"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const MarketingRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Banners" element={<Banner />} />
                <Route path="AddBanner" element={<AddBanner />} />
                <Route path="EditBanner/:id" element={<EditBanner />} />
                <Route path="Coupons" element={<Coupon />} />
                <Route path="AddCoupon" element={<AddCoupon />} />
                <Route path="EditCoupon/:id" element={<EditCoupon />} />
                <Route path="Membership" element={<Membership />} />
                <Route path="AddMembershipPlan" element={<AddMembershipPlan />} />
                <Route path="EditMembershipPlan/:id" element={<EditMembershipPlan />} />
                <Route path="Subscribers" element={<Subscribers />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default MarketingRouter;
