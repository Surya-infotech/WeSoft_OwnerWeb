import { useEffect, useState, lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Box, CssBaseline, GlobalStyles, ThemeProvider, LinearProgress } from "@mui/material";
import { muiTheme } from "./theme/muiTheme.js";
import { bootstrapMuiBridgeStyles } from "./theme/bootstrapMuiBridge.js";
import "../node_modules/bootstrap/dist/css/bootstrap.min.css";
import "../node_modules/bootstrap/dist/js/bootstrap.bundle.min.js";
import './App.scss';
import AuthGuard from "./Middleware/AuthGuard.jsx";
import TokenMiddleware from "./Middleware/TokenMiddleware.jsx";
import HoriNavbar from "./Pages/Partials/HoriNavbar.jsx";
import OwnerFooter from "./Pages/Partials/OwnerFooter.jsx";
import OwnerNavbar from "./Pages/Partials/OwnerNavbar.jsx";
import LoadingSpinner from "./Pages/Custom/LoadingSpinner.jsx";
import DashboardSkeleton from "./Pages/Custom/DashboardSkeleton.jsx";
import ErrorBoundary from "./Pages/Custom/ErrorBoundary.jsx";
import { ToastProvider } from "./Context/ToastContext.jsx";
import { useLanguage } from "./Context/useLanguage.js";
import { useAuth } from "./Middleware/Auth.jsx";
import { requestOwnerNotificationPermission, setupForegroundNotificationListener } from "./utils/firebase.js";
import AiCopilotDrawer from "./Components/AI/AiCopilotDrawer.jsx";

// Lazy-loaded routes & routers
const Dashboard = lazy(() => import("./Pages/Home/Dashboard.jsx"));
const Logout = lazy(() => import("./Pages/General/Logout.jsx"));
const HomeRouter = lazy(() => import("./Router/Home.jsx"));
const MainRouter = lazy(() => import("./Router/Main.jsx"));
const HrmsRouter = lazy(() => import("./Router/HRMS.jsx"));
const MenuRouter = lazy(() => import("./Router/Menu.jsx"));
const ManageTableRouter = lazy(() => import("./Router/ManageTable.jsx"));
const ReportRouter = lazy(() => import("./Router/Report.jsx"));
const SystemRouter = lazy(() => import("./Router/System.jsx"));
const InventoryRouter = lazy(() => import("./Router/Inventory.jsx"));
const FinanceRouter = lazy(() => import("./Router/Finance.jsx"));
const AssetRouter = lazy(() => import("./Router/Asset.jsx"));
const MarketingRouter = lazy(() => import("./Router/Marketing.jsx"));
const AiRouter = lazy(() => import("./Router/AI.jsx"));
const PageNotFound = lazy(() => import("./Pages/Partials/PageNotFound.jsx"));
const PublicKotDisplay = lazy(() => import("./Pages/Public/PublicKotDisplay.jsx"));
const PublicPosOrder = lazy(() => import("./Pages/Public/PublicPosOrder.jsx"));
const PublicCustomerDisplay = lazy(() => import("./Pages/Public/PublicCustomerDisplay.jsx"));

const GlobalLoadingBar = () => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let activeRequests = 0;
    const originalFetch = window.fetch;

    window.fetch = async (...args) => {
      activeRequests++;
      setLoading(true);
      try {
        return await originalFetch(...args);
      } finally {
        activeRequests = Math.max(0, activeRequests - 1);
        if (activeRequests === 0) {
          setLoading(false);
        }
      }
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  if (!loading) return null;

  return (
    <LinearProgress
      sx={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "4px",
        zIndex: 9999,
        backgroundColor: "color-mix(in srgb, var(--primary-color) 20%, transparent)",
        "& .MuiLinearProgress-bar": {
          backgroundColor: "var(--primary-color)",
        },
      }}
    />
  );
};

const AppContent = () => {
  const location = useLocation();
  const { translations } = useLanguage();
  const { token, isImpersonated, impersonatedOwnerName, logoutUser } = useAuth();
  const landingUrl = import.meta.env.VITE_URL || "/";
  const [aiCopilotOpen, setAiCopilotOpen] = useState(false);
  const [aiCopilotPrompt, setAiCopilotPrompt] = useState("");

  useEffect(() => {
    const handleOpenCopilot = (ev) => {
      const prompt = ev?.detail?.prompt || "";
      setAiCopilotPrompt(prompt);
      setAiCopilotOpen(true);
    };
    window.addEventListener("savoryops:open-ai-copilot", handleOpenCopilot);
    return () => window.removeEventListener("savoryops:open-ai-copilot", handleOpenCopilot);
  }, []);

  const handleExitImpersonation = () => {
    logoutUser();
    window.close();
    window.location.href = landingUrl;
  };

  // Register Web Push notification token for Owner when logged in
  useEffect(() => {
    const isPublicPage = location.pathname.includes("/kot") || location.pathname.includes("/pos") || location.pathname.toLowerCase().includes("customerdisplay");
    if (token && !isPublicPage) {
      requestOwnerNotificationPermission(token);
      setupForegroundNotificationListener();
    }
  }, [token]);

  useEffect(() => {
    const ensureFavicon = () => {
      let icon = document.querySelector("link[rel='icon']");
      if (!icon) {
        icon = document.createElement("link");
        icon.rel = "icon";
        document.head.appendChild(icon);
      }
      icon.type = "image/x-icon";
      icon.href = "/favicon.ico";

      let shortcut = document.querySelector("link[rel='shortcut icon']");
      if (!shortcut) {
        shortcut = document.createElement("link");
        shortcut.rel = "shortcut icon";
        document.head.appendChild(shortcut);
      }
      shortcut.type = "image/x-icon";
      shortcut.href = "/favicon.ico";
    };
    ensureFavicon();
  }, [location.pathname]);

  return (
    <>
      {isImpersonated && (
        <Box
          role="region"
          aria-label={translations.impersonationbanner}
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 1300,
            bgcolor: "#b45309",
            color: "#ffffff",
            px: 2,
            py: 0.75,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            fontSize: "0.875rem",
            fontWeight: 600,
            boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
          }}
        >
          <span>
            {translations.impersonatingtenant}
            {impersonatedOwnerName ? `: ${impersonatedOwnerName}` : ""} ({translations.superadminsession})
          </span>
          <button
            type="button"
            className="exit-impersonation-btn"
            onClick={handleExitImpersonation}
          >
            {translations.exitimpersonation}
          </button>
        </Box>
      )}
      <OwnerNavbar />
      <HoriNavbar />
      <Box
        component="main"
        className="owner-app-main"
        sx={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          width: "100%",
          minHeight: "calc(100vh - 120px)",
          boxSizing: "border-box",
          bgcolor: "background.default",
        }}
      >
        <Suspense fallback={<LoadingSpinner type="page" />}>
          <Routes>
            <Route path="/" element={<Suspense fallback={<DashboardSkeleton />}><Dashboard /></Suspense>} />
            <Route path="/Logout" element={<Logout />} />
            <Route path="/Home/*" element={<HomeRouter />} />
            <Route path="/Management/*" element={<MainRouter />} />
            <Route path="/HRMS/*" element={<HrmsRouter />} />
            <Route path="/Menu/*" element={<MenuRouter />} />
            <Route path="/ManageTables/*" element={<ManageTableRouter />} />
            <Route path="/Report/*" element={<ReportRouter />} />
            <Route path="/System/*" element={<SystemRouter />} />
            <Route path="/Inventory/*" element={<InventoryRouter />} />
            <Route path="/Finance/*" element={<FinanceRouter />} />
            <Route path="/Asset/*" element={<AssetRouter />} />
            <Route path="/Marketing/*" element={<MarketingRouter />} />
            <Route path="/AI/*" element={<AiRouter />} />
            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Suspense>
      </Box>
      <AiCopilotDrawer
        isOpen={aiCopilotOpen}
        onClose={() => setAiCopilotOpen(false)}
        initialPrompt={aiCopilotPrompt}
      />
      <OwnerFooter />
    </>
  );
};

const App = () => {
  useEffect(() => {
    // Prevent mouse-wheel scrolling from incrementing/decrementing focused number inputs across all pages.
    const handleNumberInputWheel = (event) => {
      const target = event.target;
      const numberInput =
        target instanceof HTMLElement ? target.closest('input[type="number"]') : null;
      if (numberInput && document.activeElement === numberInput) {
        numberInput.blur();
      }
    };

    document.addEventListener("wheel", handleNumberInputWheel, {
      passive: true,
      capture: true,
    });

    return () => {
      document.removeEventListener("wheel", handleNumberInputWheel, {
        capture: true,
      });
    };
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider theme={muiTheme}>
        <CssBaseline />
        <GlobalStyles styles={bootstrapMuiBridgeStyles} />
        <ToastProvider>
          <GlobalLoadingBar />
          <BrowserRouter>
            <Suspense fallback={<LoadingSpinner type="page" />}>
              <Routes>
                <Route path="/Public/KOT/:ownerId/:branchId/:stationId" element={<PublicKotDisplay />} />
                <Route path="/Public/POS/:ownerId/:branchId/:stationId" element={<PublicPosOrder />} />
                <Route path="/Public/CustomerDisplay/:ownerId/:branchId/:stationId" element={<PublicCustomerDisplay />} />
                <Route path="/token-middleware" element={<TokenMiddleware />} />
                <Route path="/*" element={<AuthGuard><AppContent /></AuthGuard>} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;