import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Home/Dashboard/dashboard.scss';

/**
 * Dedicated Dashboard Skeleton loader matching SavoryOps Owner Panel:
 * - Branch & Fiscal Year selector bar + Date filter pills
 * - 8 Executive KPI metric cards (Revenue, Today's Sales, Orders, AOV, Table Occupancy, Unsettled Bills, Kitchen Load, Low Stock)
 * - Quick Action Buttons row (POS, KOT, Tables, Expense, Inventory, Occupancy)
 * - Charts Row 1: Monthly Revenue Area Chart & Income/Expense Bar Chart
 * - Charts Row 2: Hourly Sales Distribution & Order Breakdown
 * - Bottom Row: Top Selling Items, Tables & Active Orders
 */
const DashboardSkeleton = () => {
    return (
        <div className="dashboard-container dashboard-skeleton">
            {/* Top Toolbar Placeholder: Branch & Fiscal Year Dropdowns + Date Filter Pills */}
            <div className="dash-skel-toolbar">
                {/* Branch & Fiscal Selectors */}
                <div className="dash-skel-selectors">
                    <Skeleton
                        animation="wave"
                        variant="rounded"
                        width={220}
                        height={42}
                        sx={{ borderRadius: '8px' }}
                    />
                    <Skeleton
                        animation="wave"
                        variant="rounded"
                        width={160}
                        height={42}
                        sx={{ borderRadius: '8px' }}
                    />
                </div>

                {/* Date Quick Filter Pills */}
                <div className="dash-skel-pills">
                    {Array.from({ length: 5 }).map((_, idx) => (
                        <Skeleton
                            key={idx}
                            animation="wave"
                            variant="rounded"
                            width={idx === 0 ? 70 : idx === 4 ? 80 : 90}
                            height={34}
                            sx={{ borderRadius: '20px' }}
                        />
                    ))}
                </div>
            </div>

            {/* 8 KPI Cards Grid */}
            <div className="kpi-summary-cards">
                {Array.from({ length: 8 }).map((_, idx) => (
                    <div key={idx} className="kpi-card non-clickable">
                        <div className="kpi-info">
                            <Skeleton animation="wave" variant="text" width="60%" height={16} />
                            <Skeleton animation="wave" variant="text" width="85%" height={26} sx={{ my: 0.5 }} />
                            <Skeleton animation="wave" variant="rounded" width="40%" height={16} sx={{ borderRadius: '4px' }} />
                        </div>
                        <Skeleton
                            animation="wave"
                            variant="rounded"
                            width={40}
                            height={40}
                            sx={{ borderRadius: '9px', flexShrink: 0, ml: 1.5 }}
                        />
                    </div>
                ))}
            </div>

            {/* Quick Actions Row Skeleton (6 pills) */}
            <div className="dash-skel-actions">
                {Array.from({ length: 6 }).map((_, idx) => (
                    <Skeleton
                        key={idx}
                        animation="wave"
                        variant="rounded"
                        width={140}
                        height={40}
                        sx={{ borderRadius: '8px' }}
                    />
                ))}
            </div>

            {/* Charts Grid: Row 1 (2 Large Charts) */}
            <div className="dash-skel-grid-lg">
                {/* Monthly Revenue Chart Skeleton */}
                <div className="dash-skel-card">
                    <div className="dash-skel-card-head">
                        <Skeleton animation="wave" variant="text" width={220} height={26} />
                        <Skeleton animation="wave" variant="rounded" width={90} height={28} sx={{ borderRadius: '6px' }} />
                    </div>
                    <Skeleton animation="wave" variant="rounded" width="100%" height={280} sx={{ borderRadius: '10px' }} />
                    <div className="dash-skel-chart-ticks">
                        {Array.from({ length: 12 }).map((_, i) => (
                            <Skeleton key={i} animation="wave" variant="text" width="6%" height={16} />
                        ))}
                    </div>
                </div>

                {/* Income vs Expenses Chart Skeleton */}
                <div className="dash-skel-card">
                    <div className="dash-skel-card-head">
                        <Skeleton animation="wave" variant="text" width={220} height={26} />
                        <Skeleton animation="wave" variant="rounded" width={90} height={28} sx={{ borderRadius: '6px' }} />
                    </div>
                    <Skeleton animation="wave" variant="rounded" width="100%" height={280} sx={{ borderRadius: '10px' }} />
                    <div className="dash-skel-chart-ticks">
                        {Array.from({ length: 12 }).map((_, i) => (
                            <Skeleton key={i} animation="wave" variant="text" width="6%" height={16} />
                        ))}
                    </div>
                </div>
            </div>

            {/* Charts Grid: Row 2 (Hourly Trend + Order Breakdown) */}
            <div className="dash-skel-grid-md">
                {/* Hourly Sales Trend */}
                <div className="dash-skel-card">
                    <Skeleton animation="wave" variant="text" width={200} height={26} sx={{ mb: 2 }} />
                    <Skeleton animation="wave" variant="rounded" width="100%" height={240} sx={{ borderRadius: '10px' }} />
                </div>

                {/* Order Breakdown (Pie Chart) */}
                <div className="dash-skel-card is-centered">
                    <div className="dash-skel-pie-head">
                        <Skeleton animation="wave" variant="text" width={180} height={26} />
                    </div>
                    <Skeleton animation="wave" variant="circular" width={200} height={200} />
                </div>
            </div>

            {/* Bottom Row: Top Selling Items & Orders Table */}
            <div className="dash-skel-grid-md is-last">
                <div className="dash-skel-card">
                    <Skeleton animation="wave" variant="text" width={180} height={26} sx={{ mb: 2 }} />
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="dash-skel-top-item">
                            <Skeleton animation="wave" variant="rounded" width={48} height={48} sx={{ borderRadius: '8px' }} />
                            <div className="dash-skel-full">
                                <Skeleton animation="wave" variant="text" width="60%" height={20} />
                                <Skeleton animation="wave" variant="text" width="40%" height={16} />
                            </div>
                        </div>
                    ))}
                </div>

                <div className="dash-skel-card">
                    <Skeleton animation="wave" variant="text" width={180} height={26} sx={{ mb: 2 }} />
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="dash-skel-order-row">
                            <div className="dash-skel-half">
                                <Skeleton animation="wave" variant="text" width="70%" height={20} />
                                <Skeleton animation="wave" variant="text" width="45%" height={16} />
                            </div>
                            <Skeleton animation="wave" variant="rounded" width={80} height={26} sx={{ borderRadius: '6px' }} />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default DashboardSkeleton;
