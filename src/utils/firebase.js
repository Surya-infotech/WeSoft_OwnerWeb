import { initializeApp, getApps } from "firebase/app";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyDwK5CJM5X5MwRWSpTTFjBoq5O6YuYGUYo",
  authDomain: "savoryops-notification.firebaseapp.com",
  projectId: "savoryops-notification",
  storageBucket: "savoryops-notification.firebasestorage.app",
  messagingSenderId: "166494710636",
  appId: "1:166494710636:web:dceb6ddbdbb326daf1e149"
};

// Initialize Firebase App singleton
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

let messagingInstance = null;
let isRegistrationInProgress = false;
let lastRegisteredFcmToken = null;

const getFirebaseMessaging = async () => {
  if (typeof window === "undefined") return null;
  const supported = await isSupported().catch(() => false);
  if (!supported) {
    console.warn("[FCM] Firebase messaging is not supported in this browser environment. window.isSecureContext =", window.isSecureContext);
    return null;
  }
  if (!messagingInstance) {
    messagingInstance = getMessaging(app);
  }
  return messagingInstance;
};

/**
 * Request notification permission, register service worker, and send FCM token to backend.
 *
 * @param {string} token - Owner JWT token
 * @returns {Promise<string|null>} - FCM device token
 */
export const requestOwnerNotificationPermission = async (token) => {
  if (typeof window === "undefined") return null;

  // Prevent duplicate concurrent requests (e.g. from React StrictMode)
  if (isRegistrationInProgress) {
    return lastRegisteredFcmToken;
  }

  if (!window.isSecureContext) {
    console.warn(
      "[FCM] Insecure origin detected (" + window.location.origin + "). " +
      "Web Push and Service Workers require HTTPS or localhost. " +
      "For local development on custom domains (*.savoryops.local), enable Chrome flag: chrome://flags/#unsafely-treat-insecure-origin-as-secure"
    );
  }

  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    console.warn("[FCM] Push notifications are not supported in this browser (Notification or serviceWorker missing).");
    return null;
  }

  try {
    isRegistrationInProgress = true;
    const messaging = await getFirebaseMessaging();
    if (!messaging) {
      console.warn("[FCM] Could not initialize Firebase messaging instance.");
      return null;
    }

    // Request browser permission
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return null;
    }

    // Register service worker explicitly for reliability
    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js", {
      scope: "/"
    });
    try {
      await registration.update();
    } catch {
      // Ignore
    }

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || undefined;
    const tokenOptions = { serviceWorkerRegistration: registration };
    if (vapidKey) tokenOptions.vapidKey = vapidKey;

    const fcmToken = await getToken(messaging, tokenOptions);
    if (!fcmToken) {
      console.warn("[FCM] No registration token returned by Firebase.");
      return null;
    }

    // If this token was already successfully registered in this session, avoid re-sending
    if (lastRegisteredFcmToken === fcmToken) {
      return fcmToken;
    }

    // Send token to backend (always ensure backend database has the latest token)
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    if (token && backendUrl) {
      const response = await fetch(`${backendUrl}/General/owner/save-fcm-token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "x-user": "admin"
        },
        body: JSON.stringify({
          fcmToken,
          device: "Web Browser"
        })
      });

      if (response.ok) {
        lastRegisteredFcmToken = fcmToken;
        localStorage.setItem("SAVORYOPS_OWNER_FCM_TOKEN", fcmToken);
      } else {
        const resData = await response.json().catch(() => ({}));
        console.warn("⚠️ [FCM] Failed to save owner token on backend:", response.status, resData);
      }
    } else {
      console.warn("⚠️ [FCM] Token or Backend URL missing. token exists:", !!token, "backendUrl:", backendUrl);
    }

    return fcmToken;
  } catch (err) {
    console.error("[FCM] Error requesting owner notification permission:", err);
    return null;
  } finally {
    isRegistrationInProgress = false;
  }
};

/**
 * Remove FCM token from backend upon logout.
 *
 * @param {string} token - Owner JWT token
 */
export const removeOwnerFcmToken = async (token) => {
  const fcmToken = localStorage.getItem("SAVORYOPS_OWNER_FCM_TOKEN");
  if (!fcmToken) return;

  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  if (backendUrl) {
    try {
      const headers = {
        "Content-Type": "application/json",
        "x-user": "admin"
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      await fetch(`${backendUrl}/General/owner/remove-fcm-token`, {
        method: "POST",
        headers,
        body: JSON.stringify({ fcmToken })
      });
    } catch (err) {
      console.error("[FCM] Error removing owner FCM token:", err);
    } finally {
      lastRegisteredFcmToken = null;
      localStorage.removeItem("SAVORYOPS_OWNER_FCM_TOKEN");
    }
  }
};

let foregroundListenerRegistered = false;

/**
 * Setup foreground notification listener.
 *
 * @param {Function} [onReceive] - Optional custom handler
 */
export const setupForegroundNotificationListener = async (onReceive) => {
  const messaging = await getFirebaseMessaging();
  if (!messaging) return;

  if (foregroundListenerRegistered) {
    return;
  }
  foregroundListenerRegistered = true;

  onMessage(messaging, (payload) => {
    const title = payload.notification?.title || payload.data?.title || "SavoryOps Notification";
    const body = payload.notification?.body || payload.data?.body || "";
    const icon = payload.notification?.icon || payload.data?.icon || "/logo.png";
    const tag = payload.data?.tag || payload.data?.type || `${title}_${body}`;

    // Show native desktop notification ONLY IF the current document is visible/focused!
    // When the tab is in the background or hidden, the Service Worker has ALREADY displayed it.
    if (document.visibilityState === "visible" && Notification.permission === "granted") {
      try {
        new Notification(title, { body, icon, tag });
      } catch (e) {
        console.warn("[FCM] Desktop notification error:", e);
      }
    }

    // Dispatch custom window event for in-app real-time notification list refresh
    try {
      window.dispatchEvent(new CustomEvent("savoryops_notification_received", { detail: payload }));
    } catch {
      // Ignore
    }

    if (typeof onReceive === "function") {
      onReceive(payload);
    }
  });
};