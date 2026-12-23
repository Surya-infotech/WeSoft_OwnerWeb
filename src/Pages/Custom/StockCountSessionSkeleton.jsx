import Skeleton from '@mui/material/Skeleton';
import TableSkeleton from './TableSkeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * High-fidelity skeleton loader matching the StockCountSession workspace layout:
 * - Top header with session title, status pill, and Back button
 * - Meta & action bar card
 * - 4 KPI summary cards
 * - Scan-to-Count barcode bar
 * - Tabs & search toolbar + 7-column count table
 */
const StockCountSessionSkeleton = () => {
    return (
        <div className="StockCount-container">
            <div className="stockcount-container">
                {/* Top Header */}
                <div className="stockcount-header-top">
                    <div className="stockcount-title-meta">
                        <Skeleton animation="wave" variant="rounded" width={240} height={26} sx={{ borderRadius: '6px' }} />
                        <Skeleton animation="wave" variant="rounded" width={88} height={24} sx={{ borderRadius: '999px' }} />
                    </div>
                    <Skeleton animation="wave" variant="rounded" width={86} height={38} sx={{ borderRadius: '10px' }} />
                </div>

                <div className="stockcount-form-container">
                    {/* Meta & Actions Bar */}
                    <div className="sc-session-meta-bar">
                        <div className="sc-session-top-row">
                            <div className="sc-meta-chips">
                                <Skeleton animation="wave" variant="rounded" width={205} height={32} sx={{ borderRadius: '10px' }} />
                                <Skeleton animation="wave" variant="rounded" width={235} height={32} sx={{ borderRadius: '10px' }} />
                                <Skeleton animation="wave" variant="rounded" width={175} height={32} sx={{ borderRadius: '10px' }} />
                            </div>
                            <div className="sc-session-top-actions">
                                <Skeleton animation="wave" variant="rounded" width={96} height={38} sx={{ borderRadius: '10px' }} />
                                <Skeleton animation="wave" variant="rounded" width={38} height={38} sx={{ borderRadius: '10px' }} />
                            </div>
                        </div>
                        <div className="sc-session-actions-row">
                            <div className="sc-session-actions-right">
                                <Skeleton animation="wave" variant="rounded" width={92} height={38} sx={{ borderRadius: '10px' }} />
                                <Skeleton animation="wave" variant="rounded" width={155} height={38} sx={{ borderRadius: '10px' }} />
                                <Skeleton animation="wave" variant="rounded" width={175} height={38} sx={{ borderRadius: '10px' }} />
                            </div>
                        </div>
                    </div>

                    {/* 4 KPI Summary Cards */}
                    <div className="kpi-summary-cards">
                        {Array.from({ length: 4 }).map((_, idx) => (
                            <div key={idx} className="kpi-card">
                                <div className="kpi-info">
                                    <Skeleton animation="wave" variant="text" width={92} height={18} />
                                    <Skeleton animation="wave" variant="text" width={68} height={28} />
                                </div>
                                <Skeleton animation="wave" variant="rounded" width={42} height={42} sx={{ borderRadius: '10px', flexShrink: 0 }} />
                            </div>
                        ))}
                    </div>

                    {/* Scan to Count Panel */}
                    <div className="sc-scan-panel">
                        <div className="sc-scan-top-row">
                            <div className="sc-scan-title">
                                <Skeleton animation="wave" variant="rounded" width={22} height={22} sx={{ borderRadius: '6px' }} />
                                <Skeleton animation="wave" variant="text" width={115} height={22} />
                            </div>
                            <div className="sc-scan-controls">
                                <Skeleton animation="wave" variant="rounded" width={220} height={34} sx={{ borderRadius: '10px' }} />
                                <Skeleton animation="wave" variant="rounded" width={96} height={34} sx={{ borderRadius: '10px' }} />
                            </div>
                        </div>
                        <div className="sc-scan-input-form">
                            <Skeleton animation="wave" variant="rounded" width="100%" height={44} sx={{ borderRadius: '10px', flex: 1 }} />
                            <Skeleton animation="wave" variant="rounded" width={84} height={44} sx={{ borderRadius: '10px', flexShrink: 0 }} />
                        </div>
                    </div>

                    {/* Tabs & Search Toolbar */}
                    <div className="sc-workspace-toolbar">
                        <div className="horizontal-tabs">
                            <Skeleton animation="wave" variant="rounded" width={95} height={36} sx={{ borderRadius: '10px' }} />
                            <Skeleton animation="wave" variant="rounded" width={105} height={36} sx={{ borderRadius: '10px' }} />
                            <Skeleton animation="wave" variant="rounded" width={90} height={36} sx={{ borderRadius: '10px' }} />
                            <Skeleton animation="wave" variant="rounded" width={120} height={36} sx={{ borderRadius: '10px' }} />
                        </div>
                        <Skeleton animation="wave" variant="rounded" width={220} height={40} sx={{ borderRadius: '10px' }} />
                    </div>

                    {/* Table */}
                    <TableSkeleton columns={7} rows={6} />
                </div>
            </div>
        </div>
    );
};

export default StockCountSessionSkeleton;
