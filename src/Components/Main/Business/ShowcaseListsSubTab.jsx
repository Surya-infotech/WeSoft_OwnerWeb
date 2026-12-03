import { useState, useEffect, useMemo } from 'react';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import CategoryIcon from '@mui/icons-material/Category';
import FastfoodIcon from '@mui/icons-material/Fastfood';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import AllInclusiveIcon from '@mui/icons-material/AllInclusive';
import SparklesIcon from '@mui/icons-material/AutoAwesome';
import LayersIcon from '@mui/icons-material/Layers';
import MultiDropdown from '../../Dropdown/MultiDropdown';


const ShowcaseListsSubTab = ({
    showcases = [],
    setShowcases,
    ownerId,
    token,
    translations = {},
    adminPanelBackendPath,
}) => {
    // Reference Data States (Menus, Categories, Items, Deals)
    const [menus, setMenus] = useState([]);
    const [categories, setCategories] = useState([]);
    const [items, setItems] = useState([]);
    const [deals, setDeals] = useState([]);
    const [dataLoading, setDataLoading] = useState(true);

    // Card UI state
    const [expandedIndices, setExpandedIndices] = useState(() => {
        // Expand the first showcase by default if any exist
        return showcases.length > 0 ? [0] : [];
    });


    // Fetch reference menu items, categories, menus, deals
    useEffect(() => {
        let isMounted = true;
        const fetchReferenceData = async () => {
            if (!ownerId || !token) {
                if (isMounted) setDataLoading(false);
                return;
            }

            setDataLoading(true);
            try {
                const headers = {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                };

                const [menusRes, catsRes, itemsRes, dealsRes] = await Promise.all([
                    fetch(`${adminPanelBackendPath}/Owner/Menu/GetMenu/${ownerId}`, { method: 'GET', headers }),
                    fetch(`${adminPanelBackendPath}/Owner/Menu/GetItemCategory/${ownerId}`, { method: 'GET', headers }),
                    fetch(`${adminPanelBackendPath}/Owner/Menu/GetItem/${ownerId}`, { method: 'GET', headers }),
                    fetch(`${adminPanelBackendPath}/Owner/Menu/GetDealsBundles/${ownerId}`, { method: 'GET', headers }),
                ]);

                if (isMounted) {
                    if (menusRes.ok) {
                        const mData = await menusRes.json();
                        setMenus(Array.isArray(mData) ? mData : (mData?.menus || []));
                    }
                    if (catsRes.ok) {
                        const cData = await catsRes.json();
                        setCategories(Array.isArray(cData) ? cData : (cData?.categories || []));
                    }
                    if (itemsRes.ok) {
                        const iData = await itemsRes.json();
                        setItems(Array.isArray(iData) ? iData : (iData?.items || []));
                    }
                    if (dealsRes.ok) {
                        const dData = await dealsRes.json();
                        setDeals(Array.isArray(dData) ? dData : (dData?.dealsbundles && Array.isArray(dData.dealsbundles) ? dData.dealsbundles : []));
                    }
                }
            } catch (err) {
                console.error('Error loading menu reference data for showcases:', err);
            } finally {
                if (isMounted) setDataLoading(false);
            }
        };

        fetchReferenceData();

        return () => {
            isMounted = false;
        };
    }, [adminPanelBackendPath, ownerId, token]);

    // Toggle expand/collapse of a showcase card
    const toggleExpand = (index) => {
        setExpandedIndices((prev) =>
            prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index]
        );
    };

    // Add new Showcase List
    const handleAddShowcase = () => {
        const defaultShowcase = {
            title: '',
            subtitle: '',
            tag: '',
            tagColor: 'pill-emerald',
            type: 'item',
            itemIds: [],
            status: true,
            order: showcases.length,
        };

        const newIndex = showcases.length;
        setShowcases((prev) => [...prev, defaultShowcase]);
        setExpandedIndices((prev) => [...prev, newIndex]);
    };

    // Delete a Showcase List
    const handleDeleteShowcase = (indexToDelete) => {
        setShowcases((prev) => {
            const next = prev.filter((_, idx) => idx !== indexToDelete);
            return next.map((s, idx) => ({ ...s, order: idx }));
        });
        setExpandedIndices((prev) =>
            prev
                .filter((item) => item !== indexToDelete)
                .map((item) => (item > indexToDelete ? item - 1 : item))
        );
    };

    // Move Showcase up or down
    const handleMove = (index, direction) => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= showcases.length) return;

        setShowcases((prev) => {
            const next = [...prev];
            const temp = next[index];
            next[index] = next[targetIndex];
            next[targetIndex] = temp;
            return next.map((s, idx) => ({ ...s, order: idx }));
        });
        setExpandedIndices((prev) =>
            prev.map((i) => {
                if (i === index) return targetIndex;
                if (i === targetIndex) return index;
                return i;
            })
        );
    };

    // Change showcase content source type and keep only relevant fields
    const handleTypeChange = (index, newType) => {
        setShowcases((prev) =>
            prev.map((s, idx) => {
                if (idx !== index) return s;
                const next = { ...s, type: newType };
                delete next.menuIds;
                delete next.categoryIds;
                delete next.itemIds;
                delete next.comboIds;
                delete next.unlimitedIds;

                if (newType === 'menu') {
                    next.menuIds = [];
                } else if (newType === 'category') {
                    next.categoryIds = [];
                } else if (newType === 'item') {
                    next.itemIds = [];
                } else if (newType === 'combo') {
                    next.comboIds = [];
                } else if (newType === 'unlimited') {
                    next.unlimitedIds = [];
                }
                return next;
            })
        );
    };

    // Change a field in a showcase
    const handleFieldChange = (index, field, value) => {
        setShowcases((prev) =>
            prev.map((s, idx) => (idx === index ? { ...s, [field]: value } : s))
        );
    };

    // Filter deals by bundle type
    const comboDeals = useMemo(
        () => deals.filter((d) => String(d.bundletype || '').toLowerCase() === 'combo' && d.status !== false),
        [deals]
    );

    const unlimitedDeals = useMemo(
        () => deals.filter((d) => String(d.bundletype || '').toLowerCase() === 'unlimited' && d.status !== false),
        [deals]
    );

    const tagColorOptions = useMemo(
        () => [
            { value: 'pill-emerald', label: translations.emeraldgreen, color: '#028802', bg: 'rgba(2, 136, 2, 0.12)' },
            { value: 'pill-amber', label: translations.goldamber, color: '#d97706', bg: 'rgba(245, 158, 11, 0.14)' },
            { value: 'pill-rose', label: translations.rosered, color: '#e11d48', bg: 'rgba(244, 63, 94, 0.14)' },
            { value: 'pill-blue', label: translations.skyblue, color: '#0284c7', bg: 'rgba(2, 132, 199, 0.14)' },
            { value: 'pill-purple', label: translations.purple, color: '#7c3aed', bg: 'rgba(139, 92, 246, 0.14)' },
        ],
        [translations]
    );

    const showcaseTypes = useMemo(
        () => [
            { value: 'menu', label: translations.menu, desc: translations.menuselect, icon: RestaurantMenuIcon },
            { value: 'category', label: translations.itemcategory, desc: translations.itemcategoryselect, icon: CategoryIcon },
            { value: 'item', label: translations.specificitems, desc: translations.itemselect, icon: FastfoodIcon },
            { value: 'combo', label: translations.combodeals, desc: translations.combodealsselect, icon: LocalOfferIcon },
            { value: 'unlimited', label: translations.unlimiteddeals, desc: translations.unlimiteddealsselect, icon: AllInclusiveIcon },
        ],
        [translations]
    );

    if (dataLoading) {
        return (
            <div className="showcases-loading-wrap">
                <LoadingSpinner type="detail" />
            </div>
        );
    }

    return (
        <div className="showcase-lists-subtab-container">
            {/* Top Action Bar */}
            <div className="showcase-top-action-bar">
                <div className="showcase-action-info">
                    <h5 className="showcase-section-heading">
                        <RestaurantMenuIcon className="heading-icon" />
                        <span>{translations.showcasesections}</span>
                        <span className="showcase-count-pill">{showcases.length}</span>
                    </h5>
                </div>
                <button
                    type="button"
                    className="add-showcase-btn"
                    onClick={handleAddShowcase}
                >
                    <AddIcon />
                    <span>{translations.addshowcaselist}</span>
                </button>
            </div>

            {/* Empty State */}
            {showcases.length === 0 && (
                <div className="showcases-empty-state">
                    <div className="empty-icon-wrap">
                        <LayersIcon />
                    </div>
                    <h4>{translations.noshowcasesconfigured}</h4>
                    <p>
                        {translations.noshowcasesdesc}
                    </p>
                    <button
                        type="button"
                        className="add-showcase-btn primary"
                        onClick={handleAddShowcase}
                    >
                        <AddIcon />
                        <span>{translations.createfirstshowcase}</span>
                    </button>
                </div>
            )}

            {/* Showcase List Cards */}
            <div className="showcase-cards-stack">
                {showcases.map((showcase, index) => {
                    const isExpanded = expandedIndices.includes(index);
                    const currentTypeInfo =
                        showcaseTypes.find((t) => t.value === showcase.type) || showcaseTypes[2];
                    const TypeIcon = currentTypeInfo.icon;
                    return (
                        <div
                            key={showcase._id || index}
                            className={`showcase-editor-card ${isExpanded ? 'is-expanded' : 'is-collapsed'} ${showcase.status === false ? 'is-inactive' : ''
                                }`}
                        >
                            {/* Card Accordion Header */}
                            <div className="showcase-card-header" onClick={() => toggleExpand(index)}>
                                <div className="card-header-left">
                                    {/* Reorder Buttons */}
                                    <div className="reorder-btns-group" onClick={(e) => e.stopPropagation()}>
                                        <button
                                            type="button"
                                            className="reorder-btn"
                                            disabled={index === 0}
                                            onClick={() => handleMove(index, 'up')}
                                            title={translations.moveup}
                                        >
                                            <KeyboardArrowUpIcon fontSize="inherit" />
                                        </button>
                                        <button
                                            type="button"
                                            className="reorder-btn"
                                            disabled={index === showcases.length - 1}
                                            onClick={() => handleMove(index, 'down')}
                                            title={translations.movedown}
                                        >
                                            <KeyboardArrowDownIcon fontSize="inherit" />
                                        </button>
                                    </div>

                                    <div className="showcase-title-meta">
                                        <h6 className="showcase-card-title">
                                            {showcase.title || `${translations.showcase} #${index + 1}`}
                                        </h6>
                                        <div className="showcase-pill-tags-row">
                                            {showcase.tag && (
                                                <span className={`tag-pill-preview ${showcase.tagColor || 'pill-emerald'}`}>
                                                    <SparklesIcon className="pill-mini-icon" />
                                                    {showcase.tag}
                                                </span>
                                            )}
                                            <span className={`type-indicator-badge type-${showcase.type || 'item'}`}>
                                                <TypeIcon className="type-mini-icon" />
                                                <span>{currentTypeInfo.label}</span>
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="card-header-actions" onClick={(e) => e.stopPropagation()}>
                                    {/* Active/Inactive Switch */}
                                    <div
                                        className="showcase-status-toggle"
                                        title={showcase.status !== false ? translations.active : translations.inactive}
                                    >
                                        <CustomSwitch
                                            checked={showcase.status !== false}
                                            onChange={(e) =>
                                                handleFieldChange(
                                                    index,
                                                    'status',
                                                    e.target.checked !== undefined ? e.target.checked : !showcase.status
                                                )
                                            }
                                        />
                                    </div>

                                    {/* Delete Button */}
                                    <button
                                        type="button"
                                        className="showcase-delete-btn"
                                        onClick={() => handleDeleteShowcase(index)}
                                        title={translations.delete}
                                    >
                                        <DeleteOutlineIcon />
                                    </button>

                                    {/* Expand/Collapse Toggle Button */}
                                    <button
                                        type="button"
                                        className="showcase-expand-btn"
                                        onClick={() => toggleExpand(index)}
                                        title={isExpanded ? translations.collapse : translations.expand}
                                    >
                                        {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                    </button>
                                </div>
                            </div>

                            {/* Card Expanded Settings Body */}
                            {isExpanded && (
                                <div className="showcase-card-body">
                                    <div className="showcase-form-grid form-two-col-grid">
                                        <div className="form-group">
                                            <label htmlFor={`showcase-title-${index}`}>
                                                {translations.sectiontitle} <span className="required-star">*</span>
                                            </label>
                                            <input
                                                id={`showcase-title-${index}`}
                                                type="text"
                                                className="form-control"
                                                placeholder={translations.sectiontitleplaceholder}
                                                value={showcase.title || ''}
                                                onChange={(e) => handleFieldChange(index, 'title', e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor={`showcase-tag-${index}`}>
                                                {translations.badgetag}
                                            </label>
                                            <input
                                                id={`showcase-tag-${index}`}
                                                type="text"
                                                className="form-control"
                                                placeholder={translations.badgetagplaceholder}
                                                value={showcase.tag || ''}
                                                onChange={(e) => handleFieldChange(index, 'tag', e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label>{translations.badgecolor}</label>
                                            <div className="tag-color-picker-row">
                                                {tagColorOptions.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        className={`color-pill-btn ${opt.value} ${(showcase.tagColor || 'pill-emerald') === opt.value ? 'selected' : ''
                                                            }`}
                                                        onClick={() => handleFieldChange(index, 'tagColor', opt.value)}
                                                        title={opt.label}
                                                    >
                                                        <span className="color-swatch" />
                                                        <span>{opt.label}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Row 2 (Right): Section Description */}
                                        <div className="form-group">
                                            <label htmlFor={`showcase-subtitle-${index}`}>
                                                {translations.sectionsubtitle}
                                            </label>
                                            <textarea
                                                id={`showcase-subtitle-${index}`}
                                                className="form-control form-textarea"
                                                rows={2}
                                                placeholder={translations.sectionsubtitleplaceholder}
                                                value={showcase.subtitle || ''}
                                                onChange={(e) => handleFieldChange(index, 'subtitle', e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        {/* Row 3 (Full Width): Content Source */}
                                        <div className="form-group full-width">
                                            <label>
                                                {translations.contenttype} <span className="required-star">*</span>
                                            </label>
                                            <div className="type-selector-pills">
                                                {showcaseTypes.map((typeOpt) => {
                                                    const isSelected = (showcase.type || 'item') === typeOpt.value;
                                                    const OptIcon = typeOpt.icon;
                                                    return (
                                                        <button
                                                            key={typeOpt.value}
                                                            type="button"
                                                            className={`type-pill-btn ${isSelected ? 'selected' : ''}`}
                                                            onClick={() => handleTypeChange(index, typeOpt.value)}
                                                            title={typeOpt.desc}
                                                        >
                                                            <OptIcon className="type-pill-icon" />
                                                            <span>{typeOpt.label}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        {/* Row 4 (Full Width): Multi-Selection Dropdown for Selected Source - Same pattern as AddItem */}
                                        {showcase.type === 'menu' && (
                                            <div className="form-group full-width">
                                                <MultiDropdown
                                                    label={<>{translations.menuselect} <span className="required-star">*</span></>}
                                                    options={menus.map((m) => ({
                                                        label: m.menuname,
                                                        value: Number(m.menuid),
                                                    }))}
                                                    selectedValue={menus
                                                        .filter((m) => {
                                                            const sel = Array.isArray(showcase.menuIds)
                                                                ? showcase.menuIds.map(Number)
                                                                : (showcase.menuId ? [Number(showcase.menuId)] : []);
                                                            return sel.includes(Number(m.menuid));
                                                        })
                                                        .map((m) => ({ label: m.menuname, value: Number(m.menuid) }))}
                                                    onValueChange={(selected) => {
                                                        const ids = (selected || []).map((it) => Number(it.value));
                                                        handleFieldChange(index, 'menuIds', ids);
                                                    }}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.menuselect}
                                                />
                                            </div>
                                        )}

                                        {showcase.type === 'category' && (
                                            <div className="form-group full-width">
                                                <MultiDropdown
                                                    label={<>{translations.itemcategoryselect} <span className="required-star">*</span></>}
                                                    options={categories.map((c) => ({
                                                        label: c.itemcategoryname,
                                                        value: Number(c.itemcategoryid),
                                                    }))}
                                                    selectedValue={categories
                                                        .filter((c) => {
                                                            const sel = Array.isArray(showcase.categoryIds)
                                                                ? showcase.categoryIds.map(Number)
                                                                : (showcase.categoryId ? [Number(showcase.categoryId)] : []);
                                                            return sel.includes(Number(c.itemcategoryid));
                                                        })
                                                        .map((c) => ({ label: c.itemcategoryname, value: Number(c.itemcategoryid) }))}
                                                    onValueChange={(selected) => {
                                                        const ids = (selected || []).map((it) => Number(it.value));
                                                        handleFieldChange(index, 'categoryIds', ids);
                                                    }}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.itemcategoryselect}
                                                />
                                            </div>
                                        )}

                                        {showcase.type === 'item' && (
                                            <div className="form-group full-width">
                                                <MultiDropdown
                                                    label={<>{translations.itemselect} <span className="required-star">*</span></>}
                                                    options={items.map((dish) => ({
                                                        label: dish.itemname,
                                                        value: Number(dish.itemid),
                                                    }))}
                                                    selectedValue={items
                                                        .filter((dish) => (showcase.itemIds || []).map(Number).includes(Number(dish.itemid)))
                                                        .map((dish) => ({
                                                            label: dish.itemname,
                                                            value: Number(dish.itemid),
                                                        }))}
                                                    onValueChange={(selected) => {
                                                        const ids = (selected || []).map((it) => Number(it.value));
                                                        handleFieldChange(index, 'itemIds', ids);
                                                    }}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.itemselect}
                                                />
                                            </div>
                                        )}

                                        {showcase.type === 'combo' && (
                                            <div className="form-group full-width">
                                                <MultiDropdown
                                                    label={<>{translations.combodealsselect} <span className="required-star">*</span></>}
                                                    options={comboDeals.map((deal) => ({
                                                        label: deal.dealsbundlesname,
                                                        value: Number(deal.dealsbundlesid),
                                                    }))}
                                                    selectedValue={comboDeals
                                                        .filter((deal) => (showcase.comboIds || []).map(Number).includes(Number(deal.dealsbundlesid)))
                                                        .map((deal) => ({
                                                            label: deal.dealsbundlesname,
                                                            value: Number(deal.dealsbundlesid),
                                                        }))}
                                                    onValueChange={(selected) => {
                                                        const ids = (selected || []).map((it) => Number(it.value));
                                                        handleFieldChange(index, 'comboIds', ids);
                                                    }}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.combodealsselect}
                                                />
                                            </div>
                                        )}

                                        {showcase.type === 'unlimited' && (
                                            <div className="form-group full-width">
                                                <MultiDropdown
                                                    label={<>{translations.unlimiteddealsselect} <span className="required-star">*</span></>}
                                                    options={unlimitedDeals.map((deal) => ({
                                                        label: deal.dealsbundlesname,
                                                        value: Number(deal.dealsbundlesid),
                                                    }))}
                                                    selectedValue={unlimitedDeals
                                                        .filter((deal) => (showcase.unlimitedIds || []).map(Number).includes(Number(deal.dealsbundlesid)))
                                                        .map((deal) => ({
                                                            label: deal.dealsbundlesname,
                                                            value: Number(deal.dealsbundlesid),
                                                        }))}
                                                    onValueChange={(selected) => {
                                                        const ids = (selected || []).map((it) => Number(it.value));
                                                        handleFieldChange(index, 'unlimitedIds', ids);
                                                    }}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    placeholder={translations.unlimiteddealsselect}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ShowcaseListsSubTab;