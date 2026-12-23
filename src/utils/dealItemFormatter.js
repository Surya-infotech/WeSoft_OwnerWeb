const formatDealItemText = (it, bundletype) => {
  if (!it) return "";
  const isUnlimitedDeal = String(bundletype || "").toLowerCase() === "unlimited";
  const isItemUnlimited = isUnlimitedDeal && Boolean(it.isunlimited ?? it.isUnlimited);
  const qty = it.quantity ?? it.qty ?? 1;
  const name = it.itemname || it.name || "";

  if (isItemUnlimited) {
    return name;
  }

  return `${qty}x ${name}`;
};

export const formatDealItemsSummary = (items, bundletype) => {
  if (!Array.isArray(items) || items.length === 0) return "";
  return items.map((it) => formatDealItemText(it, bundletype)).join(", ");
};