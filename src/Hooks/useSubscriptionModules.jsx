import { useState, useEffect, useCallback } from "react";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import { Tooltip } from "@mui/material";
import { useAuth } from "../Middleware/Auth";
import { useLanguage } from "../Context/useLanguage";

let subscriptionCache = {
  key: null,
  loaded: false,
  activePlan: null,
  modules: {},
  promise: null,
};
const cacheSubscribers = new Set();

const notifyCacheSubscribers = () => {
  for (const listener of cacheSubscribers) {
    listener({
      loaded: subscriptionCache.loaded,
      activePlan: subscriptionCache.activePlan,
      modules: subscriptionCache.modules,
    });
  }
};

export const invalidateSubscriptionModulesCache = () => {
  subscriptionCache = {
    key: null,
    loaded: false,
    activePlan: null,
    modules: {},
    promise: null,
  };
  notifyCacheSubscribers();
};

const computeSubscriptionModulesState = (subscriptionHistory) => {
  const activePlans = subscriptionHistory.filter(
    (sub) => (sub?.status || "").toLowerCase() === "active"
  );
  if (activePlans.length === 0) {
    return { activePlan: null, modules: {} };
  }

  const mergedModules = {};

  const mergeFlags = (obj) => {
    if (!obj || typeof obj !== "object") return;
    Object.entries(obj).forEach(([k, v]) => {
      if (k === "pos") return;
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

  return {
    activePlan: activePlans[0],
    modules: mergedModules,
  };
};

/**
 * Custom Hook to fetch the owner's active subscription plan
 * and check module feature permissions across the application.
 */
const useSubscriptionModules = () => {
  const { ownerId, token } = useAuth();
  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
  const cacheKey = token && ownerId ? `${ownerId}:${token}` : null;

  const [loading, setLoading] = useState(() =>
    cacheKey ? !(subscriptionCache.key === cacheKey && subscriptionCache.loaded) : false
  );
  const [activePlan, setActivePlan] = useState(() =>
    cacheKey && subscriptionCache.key === cacheKey ? subscriptionCache.activePlan : null
  );
  const [modules, setModules] = useState(() =>
    cacheKey && subscriptionCache.key === cacheKey ? subscriptionCache.modules : {}
  );

  useEffect(() => {
    const syncListener = (snapshot) => {
      if (subscriptionCache.key === cacheKey) {
        setActivePlan(snapshot.activePlan);
        setModules(snapshot.modules);
        setLoading(!snapshot.loaded);
      }
    };
    const handleInvalidate = () => {
      subscriptionCache = {
        key: null,
        loaded: false,
        activePlan: null,
        modules: {},
        promise: null,
      };
    };
    cacheSubscribers.add(syncListener);
    window.addEventListener("savoryops:subscription-invalidate", handleInvalidate);
    return () => {
      cacheSubscribers.delete(syncListener);
      window.removeEventListener("savoryops:subscription-invalidate", handleInvalidate);
    };
  }, [cacheKey]);

  const fetchSubscription = useCallback(
    async ({ force = false } = {}) => {
      if (!token || !ownerId) {
        setActivePlan(null);
        setModules({});
        setLoading(false);
        return;
      }

      if (
        !force &&
        subscriptionCache.key === cacheKey &&
        subscriptionCache.loaded
      ) {
        setActivePlan(subscriptionCache.activePlan);
        setModules(subscriptionCache.modules);
        setLoading(false);
        return;
      }

      if (!force && subscriptionCache.key === cacheKey && subscriptionCache.promise) {
        setLoading(true);
        await subscriptionCache.promise;
        return;
      }

      setLoading(true);
      const runFetch = (async () => {
        try {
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
            const nextState = computeSubscriptionModulesState(data.subscriptionHistory);
            subscriptionCache = {
              key: cacheKey,
              loaded: true,
              activePlan: nextState.activePlan,
              modules: nextState.modules,
              promise: null,
            };
          } else {
            subscriptionCache = {
              key: cacheKey,
              loaded: true,
              activePlan: null,
              modules: {},
              promise: null,
            };
          }
        } catch (err) {
          console.error("Error fetching subscription modules:", err);
          subscriptionCache = {
            key: cacheKey,
            loaded: true,
            activePlan: null,
            modules: {},
            promise: null,
          };
        } finally {
          notifyCacheSubscribers();
        }
      })();

      subscriptionCache = {
        ...subscriptionCache,
        key: cacheKey,
        loaded: false,
        promise: runFetch,
      };
      await runFetch;
    },
    [adminPanelBackendPath, cacheKey, ownerId, token]
  );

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

  const refetchSubscription = useCallback(
    () => fetchSubscription({ force: true }),
    [fetchSubscription]
  );

  return {
    loading,
    activePlan,
    modules,
    isModuleEnabled,
    hasFinanceAccess: isModuleEnabled("finance"),
    hasTableReservationAccess: isModuleEnabled("tablereservation"),
    hasInventoryAccess: isModuleEnabled("inventory"),
    hasHrmsAccess: isModuleEnabled("hrms"),
    hasAssetAccess: isModuleEnabled("assetmanagement"),
    hasCouponAccess: isModuleEnabled("coupon"),
    hasMembershipAccess: isModuleEnabled("membership"),
    hasRewardsAccess: isModuleEnabled("rewards"),
    hasGiftCardsAccess: isModuleEnabled("giftcards"),
    hasCashbackAccess: isModuleEnabled("cashback"),
    hasAiAccess: isModuleEnabled("aiassistant"),
    refetchSubscription,
  };
};

/**
 * Reusable component to render the Premium Icon with Tooltip
 */
export const PremiumBadge = ({ title, className = "" }) => {
  const { translations } = useLanguage();
  return (
    <Tooltip title={title || translations.premiumfeature} arrow>
      <WorkspacePremiumIcon
        className={`premium-badge-icon ${className}`.trim()}
      />
    </Tooltip>
  );
};

export default useSubscriptionModules;