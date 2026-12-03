import Skeleton from '@mui/material/Skeleton';

/**
 * Reusable detail page skeleton loader matching card-based information views.
 */
const DetailSkeleton = () => {
    return (
        <div
            className="detail-skeleton-wrapper"
            style={{
                width: '100%',
                padding: '24px',
                borderRadius: '12px',
                border: '1px solid var(--border-color, #e5e7eb)',
                backgroundColor: '#ffffff'
            }}
        >
            {/* Header info block */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '24px', paddingBottom: '20px', borderBottom: '1px solid var(--border-color, #f1f5f9)', position: 'relative' }}>
                <Skeleton animation="wave" variant="rounded" width={80} height={80} sx={{ borderRadius: '12px', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', maxWidth: '360px' }}>
                    <Skeleton animation="wave" variant="text" width="75%" height={28} />
                    <Skeleton animation="wave" variant="text" width="45%" height={18} />
                    <Skeleton animation="wave" variant="text" width="60%" height={16} />
                </div>
                <Skeleton animation="wave" variant="rounded" width={70} height={26} sx={{ borderRadius: '999px', position: 'absolute', top: 0, right: 0 }} />
            </div>

            {/* Grid of detail cards */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '16px',
                    marginBottom: '24px'
                }}
            >
                {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                        key={idx}
                        style={{
                            padding: '16px',
                            borderRadius: '10px',
                            border: '1px solid var(--border-color, #f1f5f9)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            backgroundColor: '#fafafa'
                        }}
                    >
                        <Skeleton animation="wave" variant="text" width="40%" height={14} />
                        <Skeleton animation="wave" variant="text" width="75%" height={20} />
                    </div>
                ))}
            </div>

            {/* Detailed data section */}
            <div
                style={{
                    padding: '20px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color, #f1f5f9)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                }}
            >
                <Skeleton animation="wave" variant="text" width="25%" height={20} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <Skeleton animation="wave" variant="rounded" width="100%" height={32} sx={{ borderRadius: '6px' }} />
                    <Skeleton animation="wave" variant="rounded" width="100%" height={32} sx={{ borderRadius: '6px' }} />
                    <Skeleton animation="wave" variant="rounded" width="85%" height={32} sx={{ borderRadius: '6px' }} />
                </div>
            </div>
        </div>
    );
};

export default DetailSkeleton;
