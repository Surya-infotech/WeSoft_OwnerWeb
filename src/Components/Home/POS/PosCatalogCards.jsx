import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import TuneIcon from "@mui/icons-material/Tune";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { isWeightedOrderItem } from "../../../utils/scaleBarcodeParser";
import { formatDealItemsSummary } from "../../../utils/dealItemFormatter";
import {
  getAddonsForItem,
  getItemDietKind,
  getPOSCardPrice,
  isDealScheduleAvailable,
} from "./posOrderHelpers";

export const PosDietIcon = ({ item, fallbackItem = null, translations }) => {
  const dietKind =
    getItemDietKind(item) || (fallbackItem ? getItemDietKind(fallbackItem) : null);
  if (!dietKind) return null;

  const isVeg = dietKind === "veg";

  return (
    <span
      className={`item-diet-icon item-diet-icon--${dietKind}`}
      aria-label={isVeg ? translations.veg : translations.nonveg}
      title={isVeg ? translations.veg : translations.nonveg}
    >
      {isVeg ? (
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="diet-svg"
        >
          <rect x="1" y="1" width="14" height="14" rx="3" stroke="#2e7d32" strokeWidth="1.6" fill="#ffffff" />
          <circle cx="8" cy="8" r="3.75" fill="#2e7d32" />
        </svg>
      ) : (
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="diet-svg"
        >
          <rect x="1" y="1" width="14" height="14" rx="3" stroke="#c62828" strokeWidth="1.6" fill="#ffffff" />
          <circle cx="8" cy="8" r="3.75" fill="#c62828" />
        </svg>
      )}
    </span>
  );
};

export const PosDealCard = ({
  deal,
  isUnlimitedDealAllowed,
  posPayload,
  selectedOrderTypeId,
  translations,
  formatPrice,
  onQuickAddDeal,
  onDealAddonClick,
}) => {
  const addonsAvailable = deal.addons && deal.addons.length > 0;
  const isUnlimited = String(deal.bundletype || "").toLowerCase() === "unlimited";
  const isOrderTypeAllowed = !isUnlimited || isUnlimitedDealAllowed;
  const isAvail = isDealScheduleAvailable(deal) && isOrderTypeAllowed;

  return (
    <article
      className={`pos-deal-card ${!isAvail ? "is-unavailable" : ""}`}
    >
      <div className={`pos-deal-card-image-wrap ${deal.imageUrl ? "" : "pos-deal-card-image-placeholder"}`}>
        <div className="pos-deal-card-top-badges">
          <PosDietIcon item={deal} translations={translations} />
          <span className={`pos-deal-type-badge pos-deal-type-badge--${String(deal.bundletype || "combo").toLowerCase()}`}>
            {deal.bundletype || "Combo"}
          </span>
        </div>
        {deal.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.dealsbundlesname}
            className="pos-deal-card-image"
          />
        ) : null}
        <div className="pos-deal-card-badge-row">
          <span className={`pos-deal-status-badge pos-deal-status-badge--${isUnlimited && !isUnlimitedDealAllowed ? "danger" : (deal.statusColor || (isAvail ? "success" : "danger"))}`}>
            {isUnlimited && !isUnlimitedDealAllowed
              ? translations.dineinquickonly
              : (deal.availabilityBadge || (isAvail ? "Available" : "Unavailable"))}
          </span>
        </div>
      </div>
      <div className="pos-deal-card-body">
        <div className="pos-deal-card-title-row">
          <span className="pos-deal-card-name" title={deal.dealsbundlesname}>
            {deal.dealsbundlesname}
          </span>
          {deal.sessionBadge ? (
            <span className="pos-deal-session-tag">
              <AccessTimeIcon className="pos-deal-session-icon" />
              {deal.sessionBadge}
            </span>
          ) : null}
        </div>

        {Array.isArray(deal.items) && deal.items.length > 0 ? (
          <div
            className="pos-deal-included-summary"
            title={formatDealItemsSummary(deal.items, deal.bundletype)}
          >
            <span className="pos-deal-included-label">{translations.includes}:</span>
            <span className="pos-deal-included-text">
              {formatDealItemsSummary(deal.items, deal.bundletype)}
            </span>
          </div>
        ) : null}

        <div className="pos-deal-card-footer">
          <span className="pos-deal-card-price">
            {formatPrice(getPOSCardPrice(deal, posPayload, selectedOrderTypeId))}
          </span>
          <div className="pos-item-card-actions">
            <button
              type="button"
              className="pos-item-action-btn pos-item-action-btn-primary"
              onClick={() => onQuickAddDeal(deal)}
              disabled={!isAvail}
              aria-label={`Add ${deal.dealsbundlesname}`}
              title={
                isUnlimited && !isUnlimitedDealAllowed
                  ? translations.dineinquickonly
                  : (!isAvail ? (deal.availabilityBadge || translations.unavailable) : translations.additem)
              }
            >
              <AddShoppingCartIcon className="pos-item-action-icon" aria-hidden />
            </button>
            {addonsAvailable ? (
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-secondary"
                onClick={() => onDealAddonClick(deal)}
                disabled={!isAvail}
                aria-label={translations.customizedealaddons}
                title={
                  isUnlimited && !isUnlimitedDealAllowed
                    ? translations.dineinquickonly
                    : translations.addonselect
                }
              >
                <TuneIcon className="pos-item-action-icon" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
};

export const PosItemCard = ({
  item,
  searchValue,
  posPayload,
  selectedOrderTypeId,
  translations,
  formatPrice,
  onQuickAdd,
  onAddonClick,
}) => {
  const addonsAvailable = getAddonsForItem(item).length > 0;
  const dietKind = getItemDietKind(item);

  return (
    <article className="pos-item-card">
      <div
        className={`pos-item-card-image-wrap ${item.imageUrl ? "" : "pos-item-card-image-placeholder"}`}
      >
        {dietKind ? (
          <span
            className={`pos-item-diet-dot pos-item-diet-dot--${dietKind}`}
            title={dietKind === "veg" ? translations.veg : translations.nonveg}
            aria-label={dietKind === "veg" ? translations.veg : translations.nonveg}
            role="img"
          />
        ) : null}
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt=""
            className="pos-item-card-image"
          />
        ) : null}
      </div>
      <div className="pos-item-card-body">
        {searchValue.trim() && item.categoryName ? (
          <span className="pos-item-card-category-tag">
            {item.categoryName}
          </span>
        ) : null}
        <span className="pos-item-card-name">
          {item.itemname}
        </span>
        <span className="pos-item-card-price">
          {formatPrice(getPOSCardPrice(item, posPayload, selectedOrderTypeId))}
          {isWeightedOrderItem(item) ? `/${item.weightUnit || "kg"}` : ""}
        </span>
        <div className="pos-item-card-actions">
          <button
            type="button"
            className="pos-item-action-btn pos-item-action-btn-primary"
            onClick={() => onQuickAdd(item)}
            aria-label={translations.additem}
            title={translations.additem}
          >
            <AddShoppingCartIcon className="pos-item-action-icon" aria-hidden />
          </button>
          {addonsAvailable ? (
            <button
              type="button"
              className="pos-item-action-btn pos-item-action-btn-secondary"
              onClick={() => onAddonClick(item)}
              aria-label={translations.addonselect || translations.AddOns}
              title={translations.addonselect || translations.AddOns}
            >
              <TuneIcon className="pos-item-action-icon" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
};
