import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import ModuleGuard from "../Middleware/ModuleGuard";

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
const Rewards = lazy(() => import("../Pages/Marketing/Rewards"));
const GiftCards = lazy(() => import("../Pages/Marketing/GiftCards"));
const GiftCardLedger = lazy(() => import("../Pages/Marketing/GiftCardLedger"));
const Cashback = lazy(() => import("../Pages/Marketing/Cashback"));
const WalletLedger = lazy(() => import("../Pages/Marketing/WalletLedger"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const MarketingRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Banners" element={<Banner />} />
                <Route path="AddBanner" element={<AddBanner />} />
                <Route path="EditBanner/:id" element={<EditBanner />} />
                <Route path="Coupons" element={<ModuleGuard module="coupon"><Coupon /></ModuleGuard>} />
                <Route path="AddCoupon" element={<ModuleGuard module="coupon"><AddCoupon /></ModuleGuard>} />
                <Route path="EditCoupon/:id" element={<ModuleGuard module="coupon"><EditCoupon /></ModuleGuard>} />
                <Route path="Membership" element={<ModuleGuard module="membership"><Membership /></ModuleGuard>} />
                <Route path="AddMembershipPlan" element={<ModuleGuard module="membership"><AddMembershipPlan /></ModuleGuard>} />
                <Route path="EditMembershipPlan/:id" element={<ModuleGuard module="membership"><EditMembershipPlan /></ModuleGuard>} />
                <Route path="Subscribers" element={<Subscribers />} />
                <Route path="Rewards" element={<ModuleGuard module="rewards"><Rewards /></ModuleGuard>} />
                <Route path="GiftCards" element={<ModuleGuard module="giftcards"><GiftCards /></ModuleGuard>} />
                <Route path="GiftCardLedger/:id" element={<ModuleGuard module="giftcards"><GiftCardLedger /></ModuleGuard>} />
                <Route path="Cashback" element={<ModuleGuard module="cashback"><Cashback /></ModuleGuard>} />
                <Route path="WalletLedger/:id" element={<ModuleGuard module="cashback"><WalletLedger /></ModuleGuard>} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default MarketingRouter;
