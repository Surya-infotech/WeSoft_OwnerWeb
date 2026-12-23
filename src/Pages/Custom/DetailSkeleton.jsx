import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * Reusable detail page skeleton loader matching card-based information views.
 */
const DetailSkeleton = () => {
    return (
        <div className="detail-skeleton-wrapper">
            {/* Header info block */}
            <div className="detail-skeleton-header">
                <Skeleton animation="wave" variant="rounded" width={80} height={80} sx={{ borderRadius: '12px', flexShrink: 0 }} />
                <div className="detail-skeleton-meta">
                    <Skeleton animation="wave" variant="text" width="75%" height={28} />
                    <Skeleton animation="wave" variant="text" width="45%" height={18} />
                    <Skeleton animation="wave" variant="text" width="60%" height={16} />
                </div>
                <Skeleton animation="wave" variant="rounded" width={70} height={26} sx={{ borderRadius: '999px', position: 'absolute', top: 0, right: 0 }} />
            </div>

            {/* Grid of detail cards */}
            <div className="detail-skeleton-grid">
                {Array.from({ length: 4 }).map((_, idx) => (
                    <div key={idx} className="detail-skeleton-stat-card">
                        <Skeleton animation="wave" variant="text" width="40%" height={14} />
                        <Skeleton animation="wave" variant="text" width="75%" height={20} />
                    </div>
                ))}
            </div>

            {/* Detailed data section */}
            <div className="detail-skeleton-section">
                <Skeleton animation="wave" variant="text" width="25%" height={20} />
                <div className="detail-skeleton-lines">
                    <Skeleton animation="wave" variant="rounded" width="100%" height={32} sx={{ borderRadius: '6px' }} />
                    <Skeleton animation="wave" variant="rounded" width="100%" height={32} sx={{ borderRadius: '6px' }} />
                    <Skeleton animation="wave" variant="rounded" width="85%" height={32} sx={{ borderRadius: '6px' }} />
                </div>
            </div>
        </div>
    );
};

export default DetailSkeleton;
