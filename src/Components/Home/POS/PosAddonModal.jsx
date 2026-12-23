const PosAddonModal = ({
  addonModalItem,
  addonOptions,
  pickedAddonIds,
  addonModalLineKey,
  translations,
  renderDietIcon,
  formatPrice,
  togglePickedAddon,
  closeAddonModal,
  handleConfirmAddons,
}) => (
  <div
    className="pos-addon-modal-backdrop"
    role="presentation"
    onClick={closeAddonModal}
  >
    <div
      className="pos-addon-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-addon-modal-title"
      onClick={(e) => e.stopPropagation()}
    >
      <h3 id="pos-addon-modal-title" className="pos-addon-modal-title">
        {renderDietIcon(addonModalItem)}
        <span>{addonModalItem.itemname}</span>
      </h3>
      <p className="pos-addon-modal-sub">
        {translations.addonselect}
      </p>
      <ul className="pos-addon-modal-list">
        {addonOptions.map((a) => (
          <li key={a.id}>
            <label className="pos-addon-option">
              <input
                type="checkbox"
                checked={pickedAddonIds.has(a.id)}
                onChange={() => togglePickedAddon(a.id)}
              />
              <span className="pos-addon-option-name">{a.name}</span>
              <span className="pos-addon-option-price">
                {formatPrice(a.price)}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="pos-addon-modal-actions">
        <button
          type="button"
          className="pos-item-action-btn pos-item-action-btn-secondary"
          onClick={closeAddonModal}
        >
          {translations.cancel}
        </button>
        <button
          type="button"
          className="pos-item-action-btn pos-item-action-btn-primary"
          onClick={handleConfirmAddons}
        >
          {addonModalLineKey
            ? translations.posupdateaddons
            : translations.additem}
        </button>
      </div>
    </div>
  </div>
);

export default PosAddonModal;
