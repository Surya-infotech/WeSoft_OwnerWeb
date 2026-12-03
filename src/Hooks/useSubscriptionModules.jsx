import { useState, useEffect, useCallback } from "react";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import { Tooltip } from "@mui/material";
import { useAuth } from "../Middleware/Auth";

/**
 * Custom Hook to fetch the owner's active subscription plan
 * and check module feature permissions across the application.
 */
const useSubscriptionModules = () => {
  const { ownerId, token } = useAuth();
  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
  const [loading, setLoading] = useState(true);
  const [activePlan, setActivePlan] = useState(null);
  const [modules, setModules] = useState({});

  const fetchSubscription = useCallback(async () => {
    if (!token || !ownerId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const response = await fetch(
        `${adminPanelBackendPath}/Subscription/GetSubscriptionHistory/${ownerId}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          },
        }
      );
      const data = await response.json();
      if (response.ok && Array.isArray(data.subscriptionHistory)) {
        const activePlans = data.subscriptionHistory.filter(
          (sub) => (sub?.status || "").toLowerCase() === "active"
        );
        if (activePlans.length > 0) {
          setActivePlan(activePlans[0]);
          const mergedModules = {};
          const mergeFlags = (obj) => {
            if (!obj || typeof obj !== "object") return;
            Object.entries(obj).forEach(([k, v]) => {
              if (v === true) {
                mergedModules[k] = true;
              } else if (mergedModules[k] === undefined && typeof v === "boolean") {
                mergedModules[k] = v;
              }
            });
          };
          activePlans.forEach((sub) => {
            mergeFlags(sub.modules);
            mergeFlags(sub.plan?.modules);
            if (Array.isArray(sub.addons)) {
              sub.addons.forEach((addon) => mergeFlags(addon?.modules));
            }
          });
          setModules(mergedModules);
        } else {
          setActivePlan(null);
          setModules({});
        }
      }
    } catch (err) {
      console.error("Error fetching subscription modules:", err);
    } finally {
      setLoading(false);
    }
  }, [adminPanelBackendPath, ownerId, token]);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const isModuleEnabled = useCallback(
    (moduleKey) => {
      if (!moduleKey) return false;
      const keyLower = String(moduleKey).toLowerCase();

      // 1. Check modules object
      if (modules && typeof modules === "object") {
        if (modules[moduleKey] !== undefined) return Boolean(modules[moduleKey]);
        if (modules[keyLower] !== undefined) return Boolean(modules[keyLower]);
      }

      // 2. Check activePlan object directly
      if (activePlan) {
        if (activePlan[moduleKey] !== undefined) return Boolean(activePlan[moduleKey]);
        if (activePlan[keyLower] !== undefined) return Boolean(activePlan[keyLower]);
        if (activePlan.plan?.[moduleKey] !== undefined)
          return Boolean(activePlan.plan[moduleKey]);
        if (activePlan.plan?.[keyLower] !== undefined)
          return Boolean(activePlan.plan[keyLower]);
      }

      return false;
    },
    [modules, activePlan]
  );

  return {
    loading,
    activePlan,
    modules,
    isModuleEnabled,
    hasTableReservationAccess: isModuleEnabled("tablereservation"),
    hasInventoryAccess: isModuleEnabled("inventory"),
    hasAssetAccess: isModuleEnabled("assetmanagement"),
    hasCouponAccess: isModuleEnabled("coupon"),
    hasMembershipAccess: isModuleEnabled("membership"),
    refetchSubscription: fetchSubscription,
  };
};

/**
 * Reusable component to render the Premium Icon with Tooltip
 */
export const PremiumBadge = ({ title = "Premium Feature", className = "" }) => (
  <Tooltip title={title} arrow>
    <WorkspacePremiumIcon
      className={`premium-badge-icon ${className}`.trim()}
    />
  </Tooltip>
);

export default useSubscriptionModules;