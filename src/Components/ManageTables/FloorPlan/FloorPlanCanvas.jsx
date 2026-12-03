import { useEffect, useMemo, useRef, useState } from 'react';
import Tooltip from '@mui/material/Tooltip';
import GridViewIcon from '@mui/icons-material/GridView';
import SaveIcon from '@mui/icons-material/Save';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import LockIcon from '@mui/icons-material/Lock';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useLanguage } from '../../../Context/useLanguage';
import Dropdown from '../../Dropdown/Dropdown';
import '../../../Scss/ManageTables/Table/floorplan.scss';

const getDefaultTableLayout = (tbl, idx) => {
    const raw = tbl?.layout || {};
    const hasCoords =
        raw.x !== null && raw.x !== undefined && !isNaN(Number(raw.x)) &&
        raw.y !== null && raw.y !== undefined && !isNaN(Number(raw.y));
    if (hasCoords) {
        return {
            x: Number(raw.x),
            y: Number(raw.y),
            width: Number(raw.width) || 15,
            height: Number(raw.height) || 15,
            shape: raw.shape || 'rect',
            rotation: Number(raw.rotation) || 0,
        };
    }
    const cols = 4;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
        x: 5 + col * 23,
        y: 8 + row * 24,
        width: 17,
        height: 17,
        shape: raw.shape || 'rect',
        rotation: Number(raw.rotation) || 0,
    };
};

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

/**
 * Reusable interactive Floor Plan component supporting:
 * - mode="designer": drag-and-drop table placement, shape/size/rotation editing, Save Layout
 * - mode="picker": time-slot locked visual table selection (single or multi-table combine)
 */
const FloorPlanCanvas = ({
    mode = 'picker',
    tables = [],
    areas = [],
    selectedTableIds = [],
    onSelectionChange = null,
    onSaveLayout = null,
    savingLayout = false,
    allowMultiSelect = false,
    allowUnderCapacitySelect = false,
    allowOccupiedSelect = false,
    compact = false,
}) => {
    const { translations } = useLanguage();
    const canvasRef = useRef(null);

    const resolvedAreas = useMemo(() => {
        if (Array.isArray(areas) && areas.length > 0) {
            return areas.map((a) => ({
                areaid: Number(a.areaid),
                areaname: a.areaname || `Area ${a.areaid}`,
                tables: Array.isArray(a.tables) ? a.tables : tables.filter((t) => Number(t.areaid) === Number(a.areaid)),
            }));
        }
        const map = new Map();
        tables.forEach((t) => {
            const aId = Number(t.areaid);
            if (!map.has(aId)) {
                map.set(aId, { areaid: aId, areaname: t.areaname || 'Main Area', tables: [] });
            }
            map.get(aId).tables.push(t);
        });
        return Array.from(map.values());
    }, [areas, tables]);

    const [activeAreaId, setActiveAreaId] = useState(null);
    const [draftLayouts, setDraftLayouts] = useState({});
    const [activeDesignTableId, setActiveDesignTableId] = useState(null);
    const [dragState, setDragState] = useState(null);
    const [hasLayoutChanges, setHasLayoutChanges] = useState(false);

    useEffect(() => {
        if (resolvedAreas.length > 0 && (activeAreaId === null || !resolvedAreas.some((a) => a.areaid === activeAreaId))) {
            setActiveAreaId(resolvedAreas[0].areaid);
        }
    }, [resolvedAreas, activeAreaId]);

    useEffect(() => {
        if (mode !== 'designer') return;
        const nextMap = {};
        const counters = new Map();
        tables.forEach((tbl) => {
            const aId = Number(tbl.areaid);
            const idx = counters.get(aId) || 0;
            counters.set(aId, idx + 1);
            nextMap[tbl.tableid] = getDefaultTableLayout(tbl, idx);
        });
        setDraftLayouts(nextMap);
        setHasLayoutChanges(false);
    }, [mode, tables]);

    const currentArea = useMemo(
        () => resolvedAreas.find((a) => a.areaid === activeAreaId) || resolvedAreas[0] || null,
        [resolvedAreas, activeAreaId]
    );

    const visibleTables = useMemo(() => {
        if (!currentArea) return [];
        if (Array.isArray(currentArea.tables) && currentArea.tables.length > 0) {
            return currentArea.tables;
        }
        return tables.filter((t) => Number(t.areaid) === Number(currentArea.areaid));
    }, [currentArea, tables]);

    useEffect(() => {
        if (mode !== 'designer' || !dragState) return;

        const handlePointerMove = (e) => {
            const rect = canvasRef.current?.getBoundingClientRect();
            if (!rect || rect.width === 0 || rect.height === 0) return;

            const deltaX = ((e.clientX - dragState.startX) / rect.width) * 100;
            const deltaY = ((e.clientY - dragState.startY) / rect.height) * 100;

            setDraftLayouts((prev) => {
                const current = prev[dragState.tableid];
                if (!current) return prev;
                const nextX = Math.round(clamp(dragState.origX + deltaX, 0, 100 - current.width));
                const nextY = Math.round(clamp(dragState.origY + deltaY, 0, 100 - current.height));
                return {
                    ...prev,
                    [dragState.tableid]: {
                        ...current,
                        x: nextX,
                        y: nextY,
                    },
                };
            });
            setHasLayoutChanges(true);
        };

        const handlePointerUp = () => {
            setDragState(null);
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [mode, dragState]);

    const handleNodePointerDown = (e, tbl, layout) => {
        if (mode !== 'designer') return;
        e.preventDefault();
        setActiveDesignTableId(tbl.tableid);
        setDragState({
            tableid: tbl.tableid,
            startX: e.clientX,
            startY: e.clientY,
            origX: layout.x,
            origY: layout.y,
        });
    };

    const handleInspectorChange = (field, value) => {
        if (!activeDesignTableId) return;
        setDraftLayouts((prev) => {
            const cur = prev[activeDesignTableId];
            if (!cur) return prev;
            const updated = { ...cur, [field]: value };
            updated.x = clamp(updated.x, 0, 100 - updated.width);
            updated.y = clamp(updated.y, 0, 100 - updated.height);
            return { ...prev, [activeDesignTableId]: updated };
        });
        setHasLayoutChanges(true);
    };

    const handleAutoArrangeArea = () => {
        if (!visibleTables.length) return;
        setDraftLayouts((prev) => {
            const next = { ...prev };
            const cols = 4;
            visibleTables.forEach((tbl, idx) => {
                const cur = next[tbl.tableid] || getDefaultTableLayout(tbl, idx);
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                next[tbl.tableid] = {
                    ...cur,
                    x: 5 + col * 23,
                    y: 8 + row * 24,
                    width: cur.width || 17,
                    height: cur.height || 17,
                };
            });
            return next;
        });
        setHasLayoutChanges(true);
    };

    const handleTriggerSaveLayout = () => {
        if (!onSaveLayout) return;
        const payload = tables.map((tbl, idx) => ({
            _id: tbl._id,
            tableid: tbl.tableid,
            layout: draftLayouts[tbl.tableid] || getDefaultTableLayout(tbl, idx),
        }));
        onSaveLayout(payload);
    };

    const canSelectNode = (tbl) => {
        const state = tbl.slotState || (tbl.status === false ? 'inactive' : 'available');
        if (state === 'inactive' || state === 'reserved') return false;
        if (state === 'occupied_now' && !allowOccupiedSelect) return false;
        if (state === 'under_capacity' && !allowUnderCapacitySelect) return false;
        return true;
    };

    const handlePickerNodeClick = (tbl) => {
        if (!onSelectionChange || !canSelectNode(tbl)) return;
        const tId = Number(tbl.tableid);
        const alreadySelected = selectedTableIds.includes(tId);

        if (allowMultiSelect) {
            const nextIds = alreadySelected
                ? selectedTableIds.filter((id) => id !== tId)
                : [...selectedTableIds, tId];
            onSelectionChange(nextIds);
        } else {
            onSelectionChange(alreadySelected ? [] : [tId]);
        }
    };

    const selectedDesignTable = useMemo(
        () => visibleTables.find((t) => Number(t.tableid) === Number(activeDesignTableId)) || null,
        [visibleTables, activeDesignTableId]
    );
    const selectedDesignLayout = selectedDesignTable ? draftLayouts[selectedDesignTable.tableid] : null;

    if (!resolvedAreas.length) {
        return <div className="floorplan-empty">{translations.notablesfound }</div>;
    }

    return (
        <div className="floorplan-shell">
            {/* Area Tabs */}
            <div className="floorplan-area-tabs">
                {resolvedAreas.map((area) => {
                    const areaTbls = Array.isArray(area.tables) ? area.tables : [];
                    const freeCount = areaTbls.filter((t) => (t.slotState || 'available') === 'available').length;
                    return (
                        <button
                            key={area.areaid}
                            type="button"
                            className={`floorplan-area-tab ${area.areaid === currentArea?.areaid ? 'active' : ''}`}
                            onClick={() => setActiveAreaId(area.areaid)}
                        >
                            <span>{area.areaname}</span>
                            <span className="area-count-pill">
                                {mode === 'picker' ? `${freeCount}/${areaTbls.length}` : areaTbls.length}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Designer Controls Toolbar */}
            {mode === 'designer' && (
                <div className="floorplan-designer-bar">
                    <div className="designer-controls">
                        {selectedDesignTable && selectedDesignLayout ? (
                            <>
                                <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                                    {selectedDesignTable.tableno} ({selectedDesignTable.capacity} {translations.seats })
                                </span>
                                <div className="designer-field">
                                    <span>{translations.shape }:</span>
                                    <Dropdown
                                        wrapperClassName="designer-shape-dropdown"
                                        showSearch={false}
                                        options={[
                                            { label: translations.rectangle , value: 'rect' },
                                            { label: translations.square , value: 'square' },
                                            { label: translations.round , value: 'round' },
                                        ]}
                                        selectedValue={selectedDesignLayout.shape || 'rect'}
                                        onValueChange={(value) => handleInspectorChange('shape', value || 'rect')}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.shape }
                                    />
                                </div>
                                <label className="designer-field">
                                    <span>W%:</span>
                                    <input
                                        type="number"
                                        min="8"
                                        max="40"
                                        value={selectedDesignLayout.width}
                                        onChange={(e) => {
                                            const raw = e.target.value;
                                            if (raw === '') {
                                                handleInspectorChange('width', '');
                                                return;
                                            }
                                            const num = Number(raw);
                                            if (Number.isFinite(num)) {
                                                handleInspectorChange('width', num > 40 ? 40 : num);
                                            }
                                        }}
                                        onBlur={(e) => handleInspectorChange('width', clamp(Number(e.target.value) || 14, 8, 40))}
                                    />
                                </label>
                                <label className="designer-field">
                                    <span>H%:</span>
                                    <input
                                        type="number"
                                        min="8"
                                        max="40"
                                        value={selectedDesignLayout.height}
                                        onChange={(e) => {
                                            const raw = e.target.value;
                                            if (raw === '') {
                                                handleInspectorChange('height', '');
                                                return;
                                            }
                                            const num = Number(raw);
                                            if (Number.isFinite(num)) {
                                                handleInspectorChange('height', num > 40 ? 40 : num);
                                            }
                                        }}
                                        onBlur={(e) => handleInspectorChange('height', clamp(Number(e.target.value) || 14, 8, 40))}
                                    />
                                </label>
                                <button
                                    type="button"
                                    className="floor-btn"
                                    onClick={() => handleInspectorChange('rotation', ((selectedDesignLayout.rotation || 0) + 45) % 360)}
                                >
                                    <RotateRightIcon fontSize="small" />
                                    {selectedDesignLayout.rotation || 0}°
                                </button>
                            </>
                        ) : (
                            <span style={{ fontSize: 13, color: '#64748b' }}>
                                {translations.dragtabletip }
                            </span>
                        )}
                    </div>
                    <div className="designer-actions">
                        <button type="button" className="floor-btn" onClick={handleAutoArrangeArea}>
                            <GridViewIcon fontSize="small" />
                            {translations.autoarrange }
                        </button>
                        {onSaveLayout && (
                            <button
                                type="button"
                                className="floor-btn primary"
                                onClick={handleTriggerSaveLayout}
                                disabled={savingLayout || !hasLayoutChanges}
                            >
                                <SaveIcon fontSize="small" />
                                {savingLayout ? (translations.saving ) : (translations.savefloorlayout )}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Floor Canvas */}
            <div className={`floorplan-canvas-wrapper ${compact ? 'compact' : ''}`}>
                <div ref={canvasRef} className="floorplan-stage">
                    {visibleTables.map((tbl, idx) => {
                        const layout =
                            mode === 'designer'
                                ? (draftLayouts[tbl.tableid] || getDefaultTableLayout(tbl, idx))
                                : getDefaultTableLayout(tbl, idx);

                        const slotState = tbl.slotState || (tbl.status === false ? 'inactive' : 'available');
                        const isSelected =
                            mode === 'designer'
                                ? Number(activeDesignTableId) === Number(tbl.tableid)
                                : selectedTableIds.includes(Number(tbl.tableid));

                        const selectable = mode === 'designer' ? true : canSelectNode(tbl);

                        let tooltipText = `${tbl.tableno} · ${tbl.capacity} ${translations.seats }`;
                        if (mode === 'picker') {
                            if (slotState === 'reserved' && tbl.conflictingReservation) {
                                const c = tbl.conflictingReservation;
                                tooltipText = `Reserved (#${c.reservationid || ''} ${c.customername || ''}) · ${c.slotLabel || c.reservationtime}`;
                            } else if (tbl.slotReason) {
                                tooltipText = `${tooltipText} — ${tbl.slotReason}`;
                            }
                        }

                        return (
                            <Tooltip key={tbl.tableid || tbl._id} title={tooltipText} arrow>
                                <div
                                    role="button"
                                    tabIndex={selectable ? 0 : -1}
                                    onPointerDown={(e) => handleNodePointerDown(e, tbl, layout)}
                                    onClick={() => mode === 'picker' && handlePickerNodeClick(tbl)}
                                    onKeyDown={(e) => {
                                        if (mode === 'picker' && (e.key === 'Enter' || e.key === ' ')) {
                                            e.preventDefault();
                                            handlePickerNodeClick(tbl);
                                        }
                                    }}
                                    className={[
                                        'floor-table-node',
                                        `shape-${layout.shape || 'rect'}`,
                                        mode === 'designer' ? 'designer-mode' : `state-${slotState}`,
                                        isSelected ? 'is-selected' : '',
                                        mode === 'picker' && !selectable ? 'is-disabled' : '',
                                    ].filter(Boolean).join(' ')}
                                    style={{
                                        left: `${layout.x}%`,
                                        top: `${layout.y}%`,
                                        width: `${clamp(Number(layout.width) || 14, 8, 40)}%`,
                                        height: `${clamp(Number(layout.height) || 14, 8, 40)}%`,
                                        transform: layout.rotation ? `rotate(${layout.rotation}deg)` : undefined,
                                    }}
                                >
                                    <div
                                        className="node-content"
                                        style={layout.rotation ? { transform: `rotate(${-layout.rotation}deg)` } : undefined}
                                    >
                                        <span className="node-tableno">
                                            {isSelected && mode === 'picker' && (
                                                <CheckCircleIcon style={{ fontSize: 13, verticalAlign: 'middle', marginRight: 3 }} />
                                            )}
                                            {slotState === 'reserved' && mode === 'picker' && (
                                                <LockIcon style={{ fontSize: 12, verticalAlign: 'middle', marginRight: 2 }} />
                                            )}
                                            {tbl.tableno}
                                        </span>
                                        <span className="node-seats">{tbl.capacity}p</span>
                                        {mode === 'picker' && slotState === 'reserved' && tbl.conflictingReservation?.reservationtime && (
                                            <span className="node-sub">{tbl.conflictingReservation.reservationtime}</span>
                                        )}
                                        {mode === 'picker' && slotState === 'occupied_now' && (
                                            <span className="node-sub">{translations.occupied }</span>
                                        )}
                                    </div>
                                </div>
                            </Tooltip>
                        );
                    })}
                </div>
            </div>

            {/* Picker Status Legend */}
            {mode === 'picker' && (
                <div className="floorplan-legend">
                    <span className="legend-item">
                        <span className="legend-dot available" />
                        {translations.available }
                    </span>
                    <span className="legend-item">
                        <span className="legend-dot selected" />
                        {translations.selected }
                    </span>
                    <span className="legend-item">
                        <span className="legend-dot reserved" />
                        {translations.reserved }
                    </span>
                    <span className="legend-item">
                        <span className="legend-dot occupied" />
                        {translations.occupied }
                    </span>
                    <span className="legend-item">
                        <span className="legend-dot undersized" />
                        {translations.smallcapacity }
                    </span>
                </div>
            )}
        </div>
    );
};

export default FloorPlanCanvas;