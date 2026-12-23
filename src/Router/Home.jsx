import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import DashboardSkeleton from "../Pages/Custom/DashboardSkeleton";
import ModuleGuard from "../Middleware/ModuleGuard";

const Dashboard = lazy(() => import("../Pages/Home/Dashboard"));
const Kot = lazy(() => import("../Pages/Home/Kot"));
const Pos = lazy(() => import("../Pages/Home/POS"));
const Order = lazy(() => import("../Pages/Home/Order"));
const OrderDetail = lazy(() => import("../Components/Home/Order/OrderDetail"));
const TableReservation = lazy(() => import("../Pages/Home/TableReservation"));
const TableReservationDetails = lazy(() => import("../Components/Home/TableReservation/TableReservationDetails"));
const TableOrders = lazy(() => import("../Pages/Home/TableOrders"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const HomeRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Dashboard" element={
                    <Suspense fallback={<DashboardSkeleton />}>
                        <Dashboard />
                    </Suspense>
                } />
                <Route path="KOT" element={<Kot />} />
                <Route path="POS" element={<Pos />} />
                <Route path="Order" element={<Order />} />
                <Route path="OrderDetail/:id" element={<OrderDetail />} />
                <Route path="TableReservation" element={<ModuleGuard module="tablereservation"><TableReservation /></ModuleGuard>} />
                <Route path="TableReservationDetails/:id" element={<ModuleGuard module="tablereservation"><TableReservationDetails /></ModuleGuard>} />
                <Route path="TableOrders" element={<TableOrders />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default HomeRouter;