import { useCallback, useEffect, useState } from "react";

const safeJsonParse = (raw, fallback) => {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

/**
 * Manages active POS cart line mutations (`removeCartLine`, `adjustLineQty`,
 * `updateLineSpecialRequest`) and optional session-scoped draft/held orders
 * per owner branch without altering backend API contracts.
 */
export default function usePosDraftOrders({ ownerId, selectedBranch } = {}) {
  const storageKey =
    ownerId && selectedBranch
      ? `savoryops_pos_drafts_${ownerId}_${selectedBranch}`
      : "";

  const [cartLines, setCartLines] = useState([]);
  const [draftOrders, setDraftOrders] = useState(() => {
    if (!storageKey || typeof window === "undefined") return [];
    const parsed = safeJsonParse(window.sessionStorage.getItem(storageKey), []);
    return Array.isArray(parsed) ? parsed : [];
  });

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") {
      setDraftOrders([]);
      return;
    }
    const parsed = safeJsonParse(window.sessionStorage.getItem(storageKey), []);
    setDraftOrders(Array.isArray(parsed) ? parsed : []);
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(draftOrders));
    } catch {
      /* ignore quota errors */
    }
  }, [storageKey, draftOrders]);

  const removeCartLine = useCallback((key) => {
    setCartLines((prev) => prev.filter((l) => l.key !== key));
  }, []);

  const adjustLineQty = useCallback((key, delta) => {
    setCartLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const cur = Math.max(1, Number(l.quantity) || 1);
        const next = Math.max(1, cur + delta);
        return { ...l, quantity: next };
      }),
    );
  }, []);

  const updateLineSpecialRequest = useCallback((key, value) => {
    setCartLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, specialRequest: value } : l)),
    );
  }, []);

  const holdCurrentDraft = useCallback(
    (label = "") => {
      if (!cartLines.length) return null;
      const draft = {
        id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: String(label || "").trim(),
        savedAt: new Date().toISOString(),
        lines: cartLines,
      };
      setDraftOrders((prev) => [draft, ...prev].slice(0, 10));
      setCartLines([]);
      return draft;
    },
    [cartLines],
  );

  const resumeDraftOrder = useCallback(
    (draftId) => {
      const target = draftOrders.find((d) => d.id === draftId);
      if (!target) return null;
      setCartLines(Array.isArray(target.lines) ? target.lines : []);
      setDraftOrders((prev) => prev.filter((d) => d.id !== draftId));
      return target;
    },
    [draftOrders],
  );

  const deleteDraftOrder = useCallback((draftId) => {
    setDraftOrders((prev) => prev.filter((d) => d.id !== draftId));
  }, []);

  return {
    cartLines,
    setCartLines,
    removeCartLine,
    adjustLineQty,
    updateLineSpecialRequest,
    draftOrders,
    holdCurrentDraft,
    resumeDraftOrder,
    deleteDraftOrder,
  };
}
