const CHANNEL_KEYS = {
    pos: "POS",
    owner_pos: "POS",
    public_pos: "POS",
    website: "website",
    user_website: "website",
    user_app: "userapp",
    userapp: "userapp",
    employee_app: "employeeapp",
    owner_panel: "ownerpanel",
    customer: "customer",
    cron: "System",
    system: "System",
};

/** Formats raw gift-card ledger channel identifiers using active translations. */
export const formatGiftCardChannelLabel = (channel, translations) => {
    const key = String(channel || "").trim().toLowerCase();
    if (!key) return "-";
    const trKey = CHANNEL_KEYS[key];
    if (trKey && translations?.[trKey]) return translations[trKey];
    return key.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const GIFT_CARD_TYPE_KEYS = {
    issue: "issue",
    redeem: "loyaltytype_redeem",
    refund_credit: "loyaltytype_refund_credit",
    freeze: "gcfreeze",
    unfreeze: "gcunfreeze",
    cancel: "cancel",
    expire: "loyaltytype_expire",
    manual_adjust: "gctype_manual_adjust",
};

/** Formats gift-card ledger transaction types using active translations. */
export const formatGiftCardTypeLabel = (transactionType, translations) => {
    const key = String(transactionType || "").trim().toLowerCase();
    if (!key) return "-";
    const trKey = GIFT_CARD_TYPE_KEYS[key];
    if (trKey && translations?.[trKey]) return translations[trKey];
    return key.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
};
