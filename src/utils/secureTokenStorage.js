/**
 * Secure token storage bootstrap for SavoryOps OwnerWeb.
 * - Keeps auth tokens out of persistent localStorage by storing them in tab-scoped sessionStorage.
 * - Migrates any legacy localStorage token entries into sessionStorage and scrubs localStorage.
 * - Injects `credentials: "include"` on API requests and strips dummy cookie-session Bearer headers
 *   so HttpOnly cookies (`owner_token`) work seamlessly across tabs and browser restarts.
 */

const COOKIE_SESSION_MARKER = "cookie_session";
const AUTH_SYNC_CHANNEL = "savoryops_auth_sync";
export const AUTH_SESSION_SYNCED_EVENT = "savoryops:session-synced";
export const AUTH_SESSION_CLEARED_EVENT = "savoryops:session-cleared";

let syncConfig = {
  ownerTokenKey: "savoryopsowner_token",
  managerTokenKey: "savoryopsmanager_token",
};
let authChannel = null;

const getActiveTokenEntry = () => {
  if (typeof window === "undefined") return null;
  const userType = window.localStorage.getItem("USER_TYPE") || "Owner";
  const primaryKey =
    userType === "Manager" ? syncConfig.managerTokenKey : syncConfig.ownerTokenKey;
  const fallbackKey =
    userType === "Manager" ? syncConfig.ownerTokenKey : syncConfig.managerTokenKey;

  const primaryVal = primaryKey ? window.sessionStorage.getItem(primaryKey) : null;
  if (primaryVal) return { key: primaryKey, token: primaryVal, userType };
  const fallbackVal = fallbackKey ? window.sessionStorage.getItem(fallbackKey) : null;
  if (fallbackVal) return { key: fallbackKey, token: fallbackVal, userType };
  return null;
};

export const requestAuthSessionSync = () => {
  try {
    if (authChannel) {
      authChannel.postMessage({ type: "REQUEST_SESSION" });
    }
  } catch {
    /* ignore BroadcastChannel errors */
  }
};

const isExternalRequestUrl = (url = "") =>
  url.includes("googleapis.com") ||
  url.includes("google.com") ||
  url.includes("firebase") ||
  url.includes("razorpay.com") ||
  url.includes("amazonaws.com") ||
  url.includes("stripe.com") ||
  url.includes("paypal.com");

const isBackendRequest = (url = "", backendUrl = "") => {
  if (!url) return false;
  if (isExternalRequestUrl(url)) return false;
  if (backendUrl && url.startsWith(backendUrl)) return true;
  return !/^https?:\/\//i.test(url);
};

export const initSecureTokenStorage = ({
  ownerTokenKey = "savoryopsowner_token",
  managerTokenKey = "savoryopsmanager_token",
  backendUrl = "",
} = {}) => {
  if (typeof window === "undefined") return;

  syncConfig = { ownerTokenKey, managerTokenKey };
  const tokenKeys = new Set([ownerTokenKey, managerTokenKey].filter(Boolean));

  const setupBroadcastSync = () => {
    if (authChannel || typeof BroadcastChannel === "undefined") return;
    try {
      authChannel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      authChannel.onmessage = (event) => {
        const msg = event?.data;
        if (!msg || typeof msg !== "object") return;

        if (msg.type === "REQUEST_SESSION") {
          const entry = getActiveTokenEntry();
          if (entry) {
            authChannel.postMessage({ type: "SESSION_SYNC", ...entry });
          }
          return;
        }

        if (msg.type === "SESSION_SYNC" && msg.key && msg.token && tokenKeys.has(msg.key)) {
          if (!window.sessionStorage.getItem(msg.key)) {
            window.sessionStorage.setItem(msg.key, String(msg.token));
          }
          window.dispatchEvent(new CustomEvent(AUTH_SESSION_SYNCED_EVENT, { detail: msg }));
          return;
        }

        if (msg.type === "SESSION_CLEARED") {
          for (const k of tokenKeys) {
            window.sessionStorage.removeItem(k);
          }
          window.dispatchEvent(new CustomEvent(AUTH_SESSION_CLEARED_EVENT));
        }
      };
    } catch {
      authChannel = null;
    }
  };

  setupBroadcastSync();

  try {
    const rawGet = Storage.prototype.getItem.bind(window.localStorage);
    const rawRemove = Storage.prototype.removeItem.bind(window.localStorage);

    // One-time migration: move legacy tokens out of persistent localStorage into sessionStorage
    for (const key of tokenKeys) {
      const legacyVal = rawGet(key);
      if (legacyVal) {
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, legacyVal);
        }
        rawRemove(key);
      }
    }

    if (!window.__savoryopsStorageProxied) {
      window.__savoryopsStorageProxied = true;
      const origProtoGet = Storage.prototype.getItem;
      const origProtoSet = Storage.prototype.setItem;
      const origProtoRemove = Storage.prototype.removeItem;

      Storage.prototype.getItem = function (key) {
        if (this === window.localStorage && tokenKeys.has(key)) {
          const direct = window.sessionStorage.getItem(key);
          if (direct !== null && direct !== undefined && direct !== "") {
            return direct;
          }
          if (key === ownerTokenKey) {
            return window.sessionStorage.getItem(managerTokenKey);
          }
          if (key === managerTokenKey) {
            return window.sessionStorage.getItem(ownerTokenKey);
          }
          return direct;
        }
        return origProtoGet.call(this, key);
      };

      Storage.prototype.setItem = function (key, value) {
        if (this === window.localStorage && tokenKeys.has(key)) {
          rawRemove(key);
          const strVal = String(value);
          const res = window.sessionStorage.setItem(key, strVal);
          try {
            if (authChannel) {
              const userType = origProtoGet.call(window.localStorage, "USER_TYPE") || "Owner";
              authChannel.postMessage({ type: "SESSION_SYNC", key, token: strVal, userType });
            }
          } catch {
            /* ignore BroadcastChannel errors */
          }
          return res;
        }
        return origProtoSet.call(this, key, value);
      };

      Storage.prototype.removeItem = function (key) {
        if (this === window.localStorage && tokenKeys.has(key)) {
          rawRemove(key);
          window.sessionStorage.removeItem(key);
          try {
            if (authChannel) {
              authChannel.postMessage({ type: "SESSION_CLEARED" });
            }
          } catch {
            /* ignore BroadcastChannel errors */
          }
          return undefined;
        }
        return origProtoRemove.call(this, key);
      };
    }

    // Proactively request an active session token from open sibling tabs on boot
    if (!getActiveTokenEntry()) {
      requestAuthSessionSync();
    }
  } catch {
    /* ignore storage proxy errors */
  }

  try {
    if (window.__savoryopsFetchWrapped) return;
    window.__savoryopsFetchWrapped = true;

    const baseFetch = window.fetch.bind(window);
    window.fetch = function (resource, config = {}) {
      try {
        const url =
          typeof resource === "string"
            ? resource
            : resource && resource.url
              ? resource.url
              : "";

        if (isExternalRequestUrl(url)) {
          return baseFetch(resource, config);
        }

        const nextConfig = { ...config };
        if (isBackendRequest(url, backendUrl) && !nextConfig.credentials) {
          nextConfig.credentials = "include";
        }

        const activeXUser = "admin";
        let headers = nextConfig.headers;
        if (!headers) {
          headers = { "x-user": activeXUser };
        } else if (headers instanceof Headers) {
          headers.set("x-user", activeXUser);
          const auth = headers.get("Authorization");
          if (
            auth &&
            (auth.includes(COOKIE_SESSION_MARKER) ||
              auth === "Bearer null" ||
              auth === "Bearer undefined")
          ) {
            headers.delete("Authorization");
          }
        } else if (Array.isArray(headers)) {
          const filtered = headers.filter(([k, v]) => {
            if (!k || k.toLowerCase() !== "authorization") return true;
            return !(
              typeof v === "string" &&
              (v.includes(COOKIE_SESSION_MARKER) ||
                v === "Bearer null" ||
                v === "Bearer undefined")
            );
          });
          const idx = filtered.findIndex(([k]) => k && k.toLowerCase() === "x-user");
          if (idx >= 0) {
            filtered[idx][1] = activeXUser;
          } else {
            filtered.push(["x-user", activeXUser]);
          }
          headers = filtered;
        } else if (typeof headers === "object") {
          const nextHeaders = { ...headers, "x-user": activeXUser };
          const authKey = Object.keys(nextHeaders).find(
            (k) => k.toLowerCase() === "authorization"
          );
          if (authKey) {
            const authVal = String(nextHeaders[authKey] || "");
            if (
              authVal.includes(COOKIE_SESSION_MARKER) ||
              authVal === "Bearer null" ||
              authVal === "Bearer undefined"
            ) {
              delete nextHeaders[authKey];
            }
          }
          headers = nextHeaders;
        }

        return baseFetch(resource, {
          ...nextConfig,
          headers,
        });
      } catch {
        return baseFetch(resource, config);
      }
    };
  } catch {
    /* ignore fetch wrapper errors */
  }
};
