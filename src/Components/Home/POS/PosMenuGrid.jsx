import CloseIcon from "@mui/icons-material/Close";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import SearchIcon from "@mui/icons-material/Search";

/**
 * Pure presentational POS category rail, search results, deals shelf, and menu item grid.
 */
export default function PosMenuGrid({
  translations,
  dealsBundles,
  formattedItemCategories,
  searchValue,
  setSearchValue,
  selectedCatIdx,
  handleSelectCategory,
  searchMatchingDeals,
  searchMatchingItems,
  renderDealCard,
  renderItemCard,
  setDealsStripRef,
  handleDealsClickCapture,
  isDraggingDealsRef,
  selectedDealFilter,
  setSelectedDealFilter,
  filteredDeals,
  setMenuStripRef,
  handleMenuClickCapture,
  menuGroups,
  selectedMenuIdx,
  isDraggingMenuRef,
  setSelectedMenuIdx,
  visibleItems,
}) {
  return (
    <div className="pos-browser-wrap">
      <div className="pos-browser">
        <nav
          className="pos-category-rail"
          aria-label={translations.positemcategoriesaria}
        >
          <ul className="pos-category-rail-list">
            {dealsBundles.length > 0 ? (
              <li key="deals_bundles_category_pill">
                <button
                  type="button"
                  className={`pos-category-pill pos-category-pill--deals ${!searchValue.trim() && selectedCatIdx === "deals" ? "is-active" : ""}`}
                  onClick={() => handleSelectCategory("deals")}
                  aria-current={!searchValue.trim() && selectedCatIdx === "deals" ? "true" : undefined}
                >
                  <span className="pos-category-pill-deals-icon">
                    <LocalOfferIcon />
                  </span>
                  <span className="pos-category-pill-label">
                    {translations.dealsandbundles}
                  </span>
                </button>
              </li>
            ) : null}
            {formattedItemCategories.map((category, idx) => {
              const isActive = !searchValue.trim() && idx === selectedCatIdx;
              return (
                <li key={category.itemcategoryid ?? idx}>
                  <button
                    type="button"
                    className={`pos-category-pill ${isActive ? "is-active" : ""}`}
                    onClick={() => handleSelectCategory(idx)}
                    aria-current={isActive ? "true" : undefined}
                  >
                    {category.imageUrl ? (
                      <img
                        src={category.imageUrl}
                        alt=""
                        className="pos-category-pill-image"
                      />
                    ) : (
                      <span
                        className="pos-category-pill-fallback"
                        aria-hidden
                      />
                    )}
                    <span className="pos-category-pill-label">
                      {category.itemcategoryname}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="pos-browser-main">
          {searchValue.trim() ? (
            <>
              <div className="pos-search-results-strip">
                <div className="pos-search-results-info">
                  <SearchIcon className="pos-search-results-icon" />
                  <span className="pos-search-results-text">
                    {translations.searchresults}: <strong>&quot;{searchValue.trim()}&quot;</strong>
                    {" "}({searchMatchingItems.length + searchMatchingDeals.length})
                  </span>
                </div>
                <button
                  type="button"
                  className="pos-search-clear-btn"
                  onClick={() => setSearchValue("")}
                  title={translations.clearsearchquery}
                >
                  <CloseIcon fontSize="small" />
                  <span>{translations.clear}</span>
                </button>
              </div>

              <div className="pos-items-scroll">
                {searchMatchingDeals.length > 0 && (
                  <div className="pos-search-group">
                    <h6 className="pos-search-group-title">
                      {translations.dealsandbundles} ({searchMatchingDeals.length})
                    </h6>
                    <div className="pos-deal-cards">
                      {searchMatchingDeals.map(renderDealCard)}
                    </div>
                  </div>
                )}

                {searchMatchingItems.length > 0 && (
                  <div className="pos-search-group">
                    {searchMatchingDeals.length > 0 && (
                      <h6 className="pos-search-group-title">
                        {translations.items} ({searchMatchingItems.length})
                      </h6>
                    )}
                    <div className="pos-item-cards">
                      {searchMatchingItems.map(renderItemCard)}
                    </div>
                  </div>
                )}

                {searchMatchingDeals.length === 0 && searchMatchingItems.length === 0 && (
                  <div className="pos-items-empty-state">
                    <SearchIcon />
                    <p>{translations.nodatafound}</p>
                    <span className="pos-search-empty-hint">
                      {translations.noMatchingItemsFound}
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : selectedCatIdx === "deals" ? (
            <>
              <div className="pos-deals-filter-strip-wrap" ref={setDealsStripRef} onClickCapture={handleDealsClickCapture}>
                <div className="pos-deals-filter-strip" role="tablist" aria-label={translations.dealtypes}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedDealFilter === "all"}
                    className={`pos-deals-filter-chip ${selectedDealFilter === "all" ? "is-active" : ""}`}
                    onClick={() => { if (isDraggingDealsRef.current) return; setSelectedDealFilter("all"); }}
                  >
                    {translations.alldeals}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedDealFilter === "Combo"}
                    className={`pos-deals-filter-chip ${selectedDealFilter === "Combo" ? "is-active" : ""}`}
                    onClick={() => { if (isDraggingDealsRef.current) return; setSelectedDealFilter("Combo"); }}
                  >
                    {translations.combos}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedDealFilter === "Unlimited"}
                    className={`pos-deals-filter-chip ${selectedDealFilter === "Unlimited" ? "is-active" : ""}`}
                    onClick={() => { if (isDraggingDealsRef.current) return; setSelectedDealFilter("Unlimited"); }}
                  >
                    {translations.unlimited}
                  </button>
                </div>
              </div>

              <div className="pos-items-scroll">
                <div className="pos-deal-cards">
                  {filteredDeals.map(renderDealCard)}
                </div>
                {filteredDeals.length === 0 ? (
                  <div className="pos-items-empty-state">
                    <SearchIcon />
                    <p>{translations.nodatafound}</p>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div className="pos-menu-strip-wrap" ref={setMenuStripRef} onClickCapture={handleMenuClickCapture}>
                <div
                  className="pos-menu-strip"
                  role="tablist"
                  aria-label={translations.Menu}
                >
                  {menuGroups
                    .filter((group) => group?.menuDetails && (group.menuDetails.menuname || group.menuDetails.name))
                    .map((group, idx) => {
                      const isActive = idx === selectedMenuIdx;
                      const md = group.menuDetails;
                      return (
                        <button
                          key={md?.menuid ?? idx}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          className={`pos-menu-chip ${isActive ? "is-active" : ""}`}
                          onClick={() => {
                            if (isDraggingMenuRef.current) return;
                            setSelectedMenuIdx(idx);
                          }}
                        >
                          {md?.imageUrl ? (
                            <img
                              src={md.imageUrl}
                              alt=""
                              className="pos-menu-chip-image"
                            />
                          ) : null}
                          <span className="pos-menu-chip-label">
                            {md?.menuname ?? ""}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="pos-items-scroll">
                <div className="pos-item-cards">
                  {visibleItems.map(renderItemCard)}
                </div>
                {visibleItems.length === 0 ? (
                  <div className="pos-items-empty-state">
                    <SearchIcon />
                    <p>{translations.nodatafound}</p>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
