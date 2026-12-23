import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import ModuleGuard from "../Middleware/ModuleGuard";

const AiInsightsHub = lazy(() => import("../Pages/AI/AiInsightsHub"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const AiRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route
                    path="/"
                    element={
                        <ModuleGuard module="aiassistant">
                            <AiInsightsHub />
                        </ModuleGuard>
                    }
                />
                <Route
                    path="Insights"
                    element={
                        <ModuleGuard module="aiassistant">
                            <AiInsightsHub />
                        </ModuleGuard>
                    }
                />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default AiRouter;
