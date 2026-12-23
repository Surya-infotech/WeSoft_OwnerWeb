import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * Skeleton placeholder for Table Orders page.
 * Mirrors:
 * - 4 KPI summary cards (Total Tables, Occupied, Running Orders, Running Amount)
 * - Search & Filter toolbar
 * - Grid of dining table cards
 */
const DiningTablesSkeleton = () => {
    return (
        <div className="dining-tables-skeleton">
            {/* KPI Summary Cards */}
            <div className="dt-skel-kpi-grid">
                {Array.from({ length: 4 }).map((_, idx) => (
                    <div key={idx} className="dt-skel-kpi-card">
                        <div className="dt-skel-kpi-text">
                            <Skeleton variant="text" width={90} height={16} animation="wave" />
                            <Skeleton variant="text" width={50} height={28} animation="wave" />
                        </div>
                        <Skeleton variant="circular" width={42} height={42} animation="wave" />
                    </div>
                ))}
            </div>

            {/* Filter toolbar skeleton */}
            <div className="dt-skel-toolbar">
                <Skeleton variant="rounded" width={260} height={40} animation="wave" sx={{ borderRadius: '8px' }} />
                <div className="dt-skel-filters">
                    <Skeleton variant="rounded" width={110} height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                    <Skeleton variant="rounded" width={110} height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                </div>
            </div>

            {/* Dining Table Cards Grid */}
            <div className="dt-skel-cards-grid">
                {Array.from({ length: 8 }).map((_, idx) => (
                    <div key={idx} className="dt-skel-table-card">
                        <div className="dt-skel-card-head">
                            <Skeleton variant="circular" width={40} height={40} animation="wave" />
                            <div className="dt-skel-card-meta">
                                <Skeleton variant="text" width="60%" height={18} animation="wave" />
                                <Skeleton variant="text" width="40%" height={14} animation="wave" />
                            </div>
                            <Skeleton variant="rounded" width={65} height={22} animation="wave" sx={{ borderRadius: '12px' }} />
                        </div>
                        <div className="dt-skel-card-foot">
                            <Skeleton variant="text" width={70} height={16} animation="wave" />
                            <Skeleton variant="text" width={60} height={16} animation="wave" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default DiningTablesSkeleton;
