/**
 * Customer Display Synchronization Utility
 * Supports dual-screen local sync via BroadcastChannel API (0ms latency, works offline)
 * and cross-device network sync via backend API.
 */

const getChannelName = (stationId) => `savoryops_cfd_${stationId || "default"}`;
const getStorageKey = (stationId) => `savoryops_cfd_state_${stationId || "default"}`;

let channelInstance = null;
let currentChannelId = null;

const getBroadcastChannel = (stationId) => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return null;
    const chName = getChannelName(stationId);
    if (!channelInstance || currentChannelId !== chName) {
        if (channelInstance) {
            try {
                channelInstance.close();
            } catch {
                /* ignore */
            }
        }
        channelInstance = new BroadcastChannel(chName);
        currentChannelId = chName;
    }
    return channelInstance;
};

let syncDebounceTimer = null;

/**
 * Broadcasts the current POS state to the Customer Display.
 */
export const broadcastCustomerDisplayState = ({
    ownerId,
    branchId,
    stationId,
    state = "IDLE", // "IDLE" | "CART_ACTIVE" | "PAYMENT" | "ORDER_SUCCESS"
    orderType = "Quick",
    cartLines = [],
    totals = {},
    paymentInfo = null,
    orderSuccess = null,
    customerInfo = null,
    backendUrl = null,
}) => {
    if (!stationId) return;

    const payload = {
        stationId: String(stationId),
        state,
        orderType,
        cartLines,
        totals,
        paymentInfo,
        orderSuccess,
        customerInfo,
        updatedAt: Date.now(),
    };

    // 1. Instant Local Broadcast (BroadcastChannel API - zero network latency for dual-screen setups)
    try {
        const channel = getBroadcastChannel(stationId);
        if (channel) {
            channel.postMessage({ type: "CFD_SYNC", payload });
        }
    } catch (e) {
        console.warn("[CFD] BroadcastChannel error:", e);
    }

    // 2. Storage event backup (for same browser cross-window)
    try {
        localStorage.setItem(getStorageKey(stationId), JSON.stringify(payload));
    } catch {
        // quota exceeded or private mode
    }

    // 3. Network Sync to backend (debounced for rapid cart updates, immediate for payment/success)
    if (backendUrl && ownerId && branchId) {
        if (syncDebounceTimer) clearTimeout(syncDebounceTimer);

        const sendHttpSync = async () => {
            try {
                await fetch(`${backendUrl}/Owner/Home/PublicSyncCustomerDisplay/${ownerId}/${branchId}/${stationId}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
            } catch {
                // Ignore network errors - local BroadcastChannel is primary
            }
        };

        if (state === "ORDER_SUCCESS" || state === "PAYMENT" || state === "IDLE") {
            sendHttpSync();
        } else {
            syncDebounceTimer = setTimeout(sendHttpSync, 400);
        }
    }
};

/**
 * Retrieves the latest cached state from localStorage (if any).
 */
export const getCachedCustomerDisplayState = (stationId) => {
    try {
        const raw = localStorage.getItem(getStorageKey(stationId));
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Date.now() - (parsed.updatedAt || 0) < 3600000) {
                return parsed;
            }
        }
    } catch {
        /* ignore */
    }
    return null;
};

/**
 * Subscribes to real-time Customer Display updates.
 */
export const subscribeToCustomerDisplay = (stationId, onUpdate) => {
    if (!stationId || typeof onUpdate !== "function") return () => {};

    // 1. BroadcastChannel listener
    let channel = null;
    try {
        channel = getBroadcastChannel(stationId);
        if (channel) {
            channel.onmessage = (event) => {
                if (event.data?.type === "CFD_SYNC" && event.data?.payload) {
                    onUpdate(event.data.payload);
                }
            };
        }
    } catch {
        /* ignore */
    }

    // 2. Storage event listener (fires when other tabs on same origin update localStorage)
    const handleStorage = (e) => {
        if (e.key === getStorageKey(stationId) && e.newValue) {
            try {
                const parsed = JSON.parse(e.newValue);
                onUpdate(parsed);
            } catch {
                /* ignore */
            }
        }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
        window.removeEventListener("storage", handleStorage);
        if (channel) {
            channel.onmessage = null;
        }
    };
};
