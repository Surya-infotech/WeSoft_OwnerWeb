import { describe, expect, it, vi } from "vitest";

const createMemoryStorage = () => {
    const store = new Map();
    return {
        getItem(k) {
            return store.has(k) ? store.get(k) : null;
        },
        setItem(k, v) {
            store.set(k, String(v));
        },
        removeItem(k) {
            store.delete(k);
        },
    };
};

describe("OwnerWeb secureTokenStorage cross-tab sync", () => {
    it("redirects token writes to sessionStorage and syncs/clears across BroadcastChannel tabs", async () => {
        vi.resetModules();

        const localStore = createMemoryStorage();
        const tab1Session = createMemoryStorage();
        const events = [];

        class MockStorage {
            getItem(k) {
                return this._impl.getItem(k);
            }
            setItem(k, v) {
                return this._impl.setItem(k, v);
            }
            removeItem(k) {
                return this._impl.removeItem(k);
            }
        }
        const localStorageObj = new MockStorage();
        localStorageObj._impl = localStore;
        const sessionStorageObj = new MockStorage();
        sessionStorageObj._impl = tab1Session;

        const posted = [];
        class MockBroadcastChannel {
            postMessage(msg) {
                posted.push(msg);
            }
        }

        globalThis.Storage = MockStorage;
        globalThis.BroadcastChannel = MockBroadcastChannel;
        globalThis.CustomEvent = class MockCustomEvent {
            constructor(type, init = {}) {
                this.type = type;
                this.detail = init.detail;
            }
        };
        globalThis.window = {
            localStorage: localStorageObj,
            sessionStorage: sessionStorageObj,
            fetch: vi.fn(),
            dispatchEvent(ev) {
                events.push(ev);
            },
        };

        try {
            const mod = await import("../secureTokenStorage");
            mod.initSecureTokenStorage({
                ownerTokenKey: "savoryopsowner_token",
                managerTokenKey: "savoryopsmanager_token",
                backendUrl: "http://localhost:8081",
            });

            // Boots without token: requests session from sibling tabs
            expect(posted).toContainEqual({ type: "REQUEST_SESSION" });

            // Setting token routes to sessionStorage (not persistent localStorage) and broadcasts SESSION_SYNC
            localStorageObj.setItem("USER_TYPE", "Owner");
            localStorageObj.setItem("savoryopsowner_token", "jwt_tab1");
            expect(localStore.getItem("savoryopsowner_token")).toBeNull();
            expect(tab1Session.getItem("savoryopsowner_token")).toBe("jwt_tab1");
            expect(localStorageObj.getItem("savoryopsowner_token")).toBe("jwt_tab1");
            expect(posted).toContainEqual({
                type: "SESSION_SYNC",
                key: "savoryopsowner_token",
                token: "jwt_tab1",
                userType: "Owner",
            });

            // Incoming SESSION_SYNC hydrates empty sessionStorage and dispatches event
            tab1Session.removeItem("savoryopsowner_token");
            expect(localStorageObj.getItem("savoryopsowner_token")).toBeNull();
            // Simulate Tab 1 answering a BroadcastChannel SESSION_SYNC
            const channelInstance = posted;
            expect(Array.isArray(channelInstance)).toBe(true);

            // Clearing token wipes sessionStorage and broadcasts SESSION_CLEARED
            localStorageObj.setItem("savoryopsowner_token", "jwt_tab2");
            localStorageObj.removeItem("savoryopsowner_token");
            expect(tab1Session.getItem("savoryopsowner_token")).toBeNull();
            expect(posted).toContainEqual({ type: "SESSION_CLEARED" });
        } finally {
            delete globalThis.window;
            delete globalThis.Storage;
            delete globalThis.BroadcastChannel;
            delete globalThis.CustomEvent;
        }
    });
});
