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
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '16px',
                    marginBottom: '20px'
                }}
            >
                {/* Branch & Fiscal Selectors */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
            <div className="kpi-summary-cards" style={{ cursor: 'default' }}>
                {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                        key={idx}
                        className="kpi-card non-clickable"
                        style={{ cursor: 'default', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                        <div className="kpi-info" style={{ width: '100%' }}>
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
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                    marginBottom: '24px'
                }}
            >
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
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
                    gap: '20px',
                    marginBottom: '24px'
                }}
            >
                {/* Monthly Revenue Chart Skeleton */}
                <div
                    style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderRadius: '14px',
                        padding: '20px',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                        <Skeleton animation="wave" variant="text" width={220} height={26} />
                        <Skeleton animation="wave" variant="rounded" width={90} height={28} sx={{ borderRadius: '6px' }} />
                    </div>
                    <Skeleton animation="wave" variant="rounded" width="100%" height={280} sx={{ borderRadius: '10px' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px' }}>
                        {Array.from({ length: 12 }).map((_, i) => (
                            <Skeleton key={i} animation="wave" variant="text" width="6%" height={16} />
                        ))}
                    </div>
                </div>

                {/* Income vs Expenses Chart Skeleton */}
                <div
                    style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderRadius: '14px',
                        padding: '20px',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                        <Skeleton animation="wave" variant="text" width={220} height={26} />
                        <Skeleton animation="wave" variant="rounded" width={90} height={28} sx={{ borderRadius: '6px' }} />
                    </div>
                    <Skeleton animation="wave" variant="rounded" width="100%" height={280} sx={{ borderRadius: '10px' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px' }}>
                        {Array.from({ length: 12 }).map((_, i) => (
                            <Skeleton key={i} animation="wave" variant="text" width="6%" height={16} />
                        ))}
                    </div>
                </div>
            </div>

            {/* Charts Grid: Row 2 (Hourly Trend + Order Breakdown) */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
                    gap: '20px',
                    marginBottom: '24px'
                }}
            >
                {/* Hourly Sales Trend */}
                <div
                    style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderRadius: '14px',
                        padding: '20px',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                    }}
                >
                    <Skeleton animation="wave" variant="text" width={200} height={26} sx={{ mb: 2 }} />
                    <Skeleton animation="wave" variant="rounded" width="100%" height={240} sx={{ borderRadius: '10px' }} />
                </div>

                {/* Order Breakdown (Pie Chart) */}
                <div
                    style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderRadius: '14px',
                        padding: '20px',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                >
                    <div style={{ width: '100%', marginBottom: '16px' }}>
                        <Skeleton animation="wave" variant="text" width={180} height={26} />
                    </div>
                    <Skeleton animation="wave" variant="circular" width={200} height={200} />
                </div>
            </div>

            {/* Bottom Row: Top Selling Items & Orders Table */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
                    gap: '20px'
                }}
            >
                <div
                    style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderRadius: '14px',
                        padding: '20px',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                    }}
                >
                    <Skeleton animation="wave" variant="text" width={180} height={26} sx={{ mb: 2 }} />
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '12px' }}>
                            <Skeleton animation="wave" variant="rounded" width={48} height={48} sx={{ borderRadius: '8px' }} />
                            <div style={{ width: '100%' }}>
                                <Skeleton animation="wave" variant="text" width="60%" height={20} />
                                <Skeleton animation="wave" variant="text" width="40%" height={16} />
                            </div>
                        </div>
                    ))}
                </div>

                <div
                    style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderRadius: '14px',
                        padding: '20px',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                    }}
                >
                    <Skeleton animation="wave" variant="text" width={180} height={26} sx={{ mb: 2 }} />
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                            <div style={{ width: '50%' }}>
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
