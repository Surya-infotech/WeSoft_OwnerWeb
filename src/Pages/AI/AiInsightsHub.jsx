import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import RefreshIcon from '@mui/icons-material/Refresh';
import ShoppingCartCheckoutIcon from '@mui/icons-material/ShoppingCartCheckout';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import TimelineIcon from '@mui/icons-material/Timeline';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import { CircularProgress, Skeleton, Tooltip } from '@mui/material';
import { useAuth } from '../../Middleware/Auth';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import Dropdown from '../../Components/Dropdown/Dropdown';
import AlertMessage from '../Custom/AlertMessage';
import SearchInput from '../Custom/SearchInput';
import WarningModal from '../Custom/WarningModal';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import '../../Scss/Report/ReportDateFilter.scss';
import '../../Scss/AI/aiinsights.scss';

const AiInsightsHub = () => {
    const navigate = useNavigate();
    const { ownerId, token, logoutUser } = useAuth();
    const { selectedBranch, selectedFiscalYear } = useBranchFiscal();
    const { translations } = useLanguage();
    const { canView } = usePermissions();

    const typeTabs = useMemo(
        () => [
            { key: 'all', label: translations.allinsights, icon: AutoAwesomeIcon },
            { key: 'REORDER_SUGGESTION', label: translations.reorderforecasts, icon: Inventory2OutlinedIcon },
            { key: 'ANOMALY_ALERT', label: translations.anomalies, icon: WarningAmberIcon },
            { key: 'DEMAND_FORECAST', label: translations.demandforecast, icon: TimelineIcon },
            { key: 'MENU_OPTIMIZATION', label: translations.menuoptimization, icon: RestaurantMenuIcon },
            { key: 'STAFFING_PLAN', label: translations.staffingplan, icon: GroupsOutlinedIcon },
        ],
        [translations]
    );

    const typeLabels = useMemo(
        () => ({
            REORDER_SUGGESTION: translations.reorderforecast,
            ANOMALY_ALERT: translations.anomalyalert,
            DEMAND_FORECAST: translations.demandforecast,
            MENU_OPTIMIZATION: translations.menuoptimization,
            STAFFING_PLAN: translations.staffingplan,
            REVIEW_SENTIMENT: translations.reviewsentiment,
        }),
        [translations]
    );

    const severityOptions = useMemo(
        () => [
            { id: 'all', name: translations.allseverities },
            { id: 'critical', name: translations.critical },
            { id: 'warning', name: translations.warning },
            { id: 'opportunity', name: translations.opportunity },
            { id: 'info', name: translations.info },
        ],
        [translations]
    );

    const severityLabels = useMemo(
        () => ({
            critical: translations.critical,
            warning: translations.warning,
            opportunity: translations.opportunity,
            info: translations.info,
        }),
        [translations]
    );

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [activeType, setActiveType] = useState('all');
    const [severityFilter, setSeverityFilter] = useState('all');
    const [searchValue, setSearchValue] = useState('');
    const [insights, setInsights] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');

    useEffect(() => {
        if (translations.aiinsights) {
            document.title = `${translations.aiinsights} | ${softwareName}`;
        }
    }, [translations.aiinsights, softwareName]);

    const fetchInsights = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate) || !ownerId) return;
        try {
            setLoading(true);
            const branchParam = selectedBranch || 'all';
            const params = new URLSearchParams({ status: 'active' });
            if (selectedFiscalYear) params.append('fiscalYearId', String(selectedFiscalYear));

            const res = await fetch(
                `${backendUrl}/Owner/AI/Insights/${ownerId}/${branchParam}?${params.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                setInsights(Array.isArray(data.insights) ? data.insights : []);
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setLoading(false);
        }
    }, [backendUrl, logoutUser, navigate, ownerId, selectedBranch, selectedFiscalYear, token, translations.servererror]);

    useEffect(() => {
        fetchInsights();
    }, [fetchInsights]);

    const handleRefresh = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setRefreshing(true);
            const branchParam = selectedBranch || 'all';
            const res = await fetch(`${backendUrl}/Owner/AI/RefreshInsights/${ownerId}/${branchParam}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({ fiscalYearId: selectedFiscalYear || null }),
            });
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                const generatedText = translations.insightsgeneratedmsg
                    ? translations.insightsgeneratedmsg
                          .replace('{count}', String(data.insightsGenerated || 0))
                          .replace('{branches}', String(data.branchesProcessed || 0))
                    : '';
                setAlertMessage(generatedText);
                fetchInsights();
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setRefreshing(false);
        }
    };

    const handleUpdateStatus = async (insightId, status) => {
        try {
            const res = await fetch(`${backendUrl}/Owner/AI/UpdateInsightStatus/${ownerId}/${insightId}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({ status }),
            });
            if (res.ok) {
                setInsights((prev) => prev.filter((item) => item.insightid !== insightId));
            }
        } catch {
            /* ignore */
        }
    };

    const handleCreatePurchaseOrder = async (insightId) => {
        try {
            const res = await fetch(`${backendUrl}/Owner/AI/DraftPurchaseOrderFromInsight/${ownerId}/${insightId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setWarningMessage(data?.message || translations.servererror);
                return;
            }
            navigate('/Inventory/AddPurchase', {
                state: { prefillPurchase: data.prefillPurchase },
            });
        } catch {
            setWarningMessage(translations.servererror);
        }
    };

    const handleAskCopilot = (title) => {
        const prompt = translations.explainnextstepsprompt
            ? translations.explainnextstepsprompt.replace('{title}', title)
            : title;
        window.dispatchEvent(
            new CustomEvent('savoryops:open-ai-copilot', {
                detail: { prompt },
            })
        );
    };

    const typeCounts = useMemo(() => {
        const counts = {
            all: insights.length,
            REORDER_SUGGESTION: 0,
            ANOMALY_ALERT: 0,
            DEMAND_FORECAST: 0,
            MENU_OPTIMIZATION: 0,
            STAFFING_PLAN: 0,
        };
        for (const item of insights) {
            if (item?.insightType && Object.prototype.hasOwnProperty.call(counts, item.insightType)) {
                counts[item.insightType] += 1;
            }
        }
        return counts;
    }, [insights]);

    const kpiSummary = useMemo(() => {
        let alertsCount = 0;
        let opportunitiesCount = 0;
        let reorderCount = 0;

        for (const item of insights) {
            if (item?.severity === 'critical' || item?.severity === 'warning') {
                alertsCount += 1;
            }
            if (item?.severity === 'opportunity') {
                opportunitiesCount += 1;
            }
            if (item?.insightType === 'REORDER_SUGGESTION') {
                reorderCount += 1;
            }
        }

        return {
            total: insights.length,
            alertsCount,
            opportunitiesCount,
            reorderCount,
        };
    }, [insights]);

    const filteredInsights = useMemo(() => {
        const q = searchValue.trim().toLowerCase();
        return insights.filter((ins) => {
            if (activeType !== 'all' && ins.insightType !== activeType) return false;
            if (severityFilter !== 'all') {
                if (severityFilter === 'alerts') {
                    if (ins.severity !== 'critical' && ins.severity !== 'warning') return false;
                } else if ((ins.severity || 'info') !== severityFilter) {
                    return false;
                }
            }
            if (q) {
                const typeLabel = (typeLabels[ins.insightType] || ins.insightType || '').toLowerCase();
                const hay = `${ins.title || ''} ${ins.summary || ''} ${typeLabel}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [insights, activeType, severityFilter, searchValue, typeLabels]);

    const hasActiveFilters = activeType !== 'all' || severityFilter !== 'all' || searchValue.trim() !== '';

    const handleClearFilters = () => {
        setActiveType('all');
        setSeverityFilter('all');
        setSearchValue('');
    };

    if (!canView('aiInsights')) {
        return (
            <div className="AiInsights-container">
                <div className="aiinsights-container">
                    <h6 className="aiinsights-headingname">{translations.aiinsights}</h6>
                    <div className="aiinsights-form-container">
                        <div className="alert alert-warning mb-0">{translations.nopermission}</div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="AiInsights-container">
            <div className="aiinsights-container">
                <h6 className="aiinsights-headingname">{translations.aiinsights}</h6>
                <div className="aiinsights-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}

                    {/* Standard Header Toolbar */}
                    <div className="aiinsights-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={severityOptions}
                                        selectedValue={severityFilter === 'alerts' ? 'all' : severityFilter}
                                        onValueChange={(val) => setSeverityFilter(val || 'all')}
                                        labelKey="name"
                                        valueKey="id"
                                        showSearch={false}
                                        placeholder={translations.allseverities}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="aiinsights-header-actions">
                            <button
                                type="button"
                                className="secondary-action-btn"
                                onClick={() =>
                                    window.dispatchEvent(
                                        new CustomEvent('savoryops:open-ai-copilot', {
                                            detail: { prompt: translations.todaypriorityactionsprompt },
                                        })
                                    )
                                }
                            >
                                <AutoAwesomeIcon fontSize="small" />
                                <span>{translations.askcopilot}</span>
                            </button>
                            <button
                                type="button"
                                className="primary-action-btn"
                                onClick={handleRefresh}
                                disabled={refreshing || loading}
                            >
                                {refreshing ? (
                                    <CircularProgress size={16} color="inherit" />
                                ) : (
                                    <RefreshIcon fontSize="small" />
                                )}
                                <span>{refreshing ? translations.refreshing : translations.refreshinsights}</span>
                            </button>
                        </div>
                    </div>

                    {/* KPI Summary Cards */}
                    <div className="kpi-summary-cards">
                        <div
                            className={`kpi-card info ${!hasActiveFilters ? 'kpi-active' : ''}`}
                            onClick={handleClearFilters}
                        >
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.activeinsights}</span>
                                <span className="kpi-value">{kpiSummary.total}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <AutoAwesomeIcon />
                            </div>
                        </div>
                        <div
                            className={`kpi-card warning ${severityFilter === 'alerts' || severityFilter === 'warning' || severityFilter === 'critical' ? 'kpi-active' : ''}`}
                            onClick={() => {
                                setActiveType('all');
                                setSeverityFilter((prev) => (prev === 'alerts' ? 'all' : 'alerts'));
                            }}
                        >
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.criticalandwarnings}</span>
                                <span className="kpi-value">{kpiSummary.alertsCount}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <WarningAmberIcon />
                            </div>
                        </div>
                        <div
                            className={`kpi-card positive ${severityFilter === 'opportunity' ? 'kpi-active' : ''}`}
                            onClick={() => {
                                setActiveType('all');
                                setSeverityFilter((prev) => (prev === 'opportunity' ? 'all' : 'opportunity'));
                            }}
                        >
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.opportunities}</span>
                                <span className="kpi-value">{kpiSummary.opportunitiesCount}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <TrendingUpIcon />
                            </div>
                        </div>
                        <div
                            className={`kpi-card highlight ${activeType === 'REORDER_SUGGESTION' ? 'kpi-active' : ''}`}
                            onClick={() => {
                                setSeverityFilter('all');
                                setActiveType((prev) => (prev === 'REORDER_SUGGESTION' ? 'all' : 'REORDER_SUGGESTION'));
                            }}
                        >
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.reorderforecasts}</span>
                                <span className="kpi-value">{kpiSummary.reorderCount}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ShoppingCartCheckoutIcon />
                            </div>
                        </div>
                    </div>

                    {/* Category Filter Tabs (matching ReportHub) */}
                    <div className="ai-filter-tabs" role="tablist">
                        {typeTabs.map((t) => {
                            const TabIcon = t.icon;
                            const count = typeCounts[t.key] ?? 0;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeType === t.key}
                                    className={`ai-filter-tab-btn ${activeType === t.key ? 'active' : ''}`}
                                    onClick={() => setActiveType(t.key)}
                                >
                                    <TabIcon className="tab-icon" />
                                    <span>{t.label}</span>
                                    <span className="tab-pill-badge">{count}</span>
                                </button>
                            );
                        })}
                    </div>

                    {loading ? (
                        <div className="ai-insights-grid" aria-busy="true">
                            {Array.from({ length: 6 }).map((_, idx) => (
                                <div key={idx} className="ai-insight-skeleton-card">
                                    <div className="skeleton-badges-row">
                                        <Skeleton animation="wave" variant="rounded" width={110} height={24} sx={{ borderRadius: '20px' }} />
                                        <Skeleton animation="wave" variant="rounded" width={72} height={24} sx={{ borderRadius: '20px' }} />
                                    </div>
                                    <Skeleton animation="wave" variant="text" width="82%" height={24} />
                                    <Skeleton animation="wave" variant="text" width="100%" height={18} />
                                    <Skeleton animation="wave" variant="text" width="88%" height={18} />
                                    <div className="skeleton-footer-row">
                                        <div className="skeleton-cta-group">
                                            <Skeleton animation="wave" variant="rounded" width={104} height={36} sx={{ borderRadius: '10px' }} />
                                            <Skeleton animation="wave" variant="rounded" width={86} height={36} sx={{ borderRadius: '10px' }} />
                                        </div>
                                        <div className="skeleton-icon-group">
                                            <Skeleton animation="wave" variant="rounded" width={36} height={36} sx={{ borderRadius: '8px' }} />
                                            <Skeleton animation="wave" variant="rounded" width={36} height={36} sx={{ borderRadius: '8px' }} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : filteredInsights.length === 0 ? (
                        <div className="ai-empty-state">
                            <div className="empty-icon-circle">
                                <AutoAwesomeIcon />
                            </div>
                            <h6>
                                {hasActiveFilters
                                    ? translations.nomatchinginsights
                                    : translations.noactiveinsights}
                            </h6>
                            <p>
                                {hasActiveFilters
                                    ? translations.clearinsightfiltersdesc
                                    : translations.refreshinsightsdesc}
                            </p>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className="empty-clear-btn"
                                    onClick={handleClearFilters}
                                >
                                    {translations.clearsearchquery}
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="ai-insights-grid">
                            {filteredInsights.map((ins) => (
                                <div key={ins.insightid} className={`ai-insight-card severity-${ins.severity || 'info'}`}>
                                    <div className="card-top-badges">
                                        <span className="type-tag">{typeLabels[ins.insightType] || ins.insightType}</span>
                                        <span className={`severity-tag ${ins.severity || 'info'}`}>
                                            {severityLabels[ins.severity || 'info'] || ins.severity || 'info'}
                                        </span>
                                    </div>
                                    <h6>{ins.title}</h6>
                                    <p>{ins.summary}</p>
                                    <div className="card-actions">
                                        <div className="card-primary-actions">
                                            {ins.insightType === 'REORDER_SUGGESTION' ? (
                                                <button
                                                    type="button"
                                                    className="ai-card-cta-solid"
                                                    onClick={() => handleCreatePurchaseOrder(ins.insightid)}
                                                >
                                                    <ShoppingCartCheckoutIcon sx={{ fontSize: 16 }} />
                                                    <span>{translations.createpo}</span>
                                                </button>
                                            ) : ins.deepLinkRoute ? (
                                                <button
                                                    type="button"
                                                    className="ai-card-cta-outline"
                                                    onClick={() => navigate(ins.deepLinkRoute)}
                                                >
                                                    <span>{translations.viewreport}</span>
                                                    <OpenInNewIcon sx={{ fontSize: 14 }} />
                                                </button>
                                            ) : null}
                                            <button
                                                type="button"
                                                className="ai-card-ask-btn"
                                                onClick={() => handleAskCopilot(ins.title)}
                                            >
                                                <AutoAwesomeIcon sx={{ fontSize: 14 }} />
                                                <span>{translations.askai}</span>
                                            </button>
                                        </div>
                                        <div className="card-status-actions">
                                            <Tooltip title={translations.acknowledge} arrow>
                                                <button
                                                    type="button"
                                                    className="ai-icon-action-btn ack"
                                                    aria-label={translations.acknowledgeinsight}
                                                    onClick={() => handleUpdateStatus(ins.insightid, 'acknowledged')}
                                                >
                                                    <CheckCircleOutlineIcon sx={{ fontSize: 18 }} />
                                                </button>
                                            </Tooltip>
                                            <Tooltip title={translations.dismiss} arrow>
                                                <button
                                                    type="button"
                                                    className="ai-icon-action-btn dismiss"
                                                    aria-label={translations.dismissinsight}
                                                    onClick={() => handleUpdateStatus(ins.insightid, 'dismissed')}
                                                >
                                                    <CloseIcon sx={{ fontSize: 18 }} />
                                                </button>
                                            </Tooltip>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AiInsightsHub;
