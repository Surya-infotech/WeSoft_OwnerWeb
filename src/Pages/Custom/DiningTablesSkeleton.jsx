import Skeleton from '@mui/material/Skeleton';

/**
 * Skeleton placeholder for Table Orders page.
 * Mirrors:
 * - 4 KPI summary cards (Total Tables, Occupied, Running Orders, Running Amount)
 * - Search & Filter toolbar
 * - Grid of dining table cards
 */
const DiningTablesSkeleton = () => {
    return (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px', pointerEvents: 'none' }}>
            {/* KPI Summary Cards */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '14px',
                    width: '100%'
                }}
            >
                {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                        key={idx}
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '16px 20px',
                            borderRadius: '12px',
                            border: '1px solid var(--border-color, #e5e7eb)',
                            backgroundColor: 'var(--page-color, #ffffff)',
                            boxShadow: 'var(--shadow-sm, 0 1px 3px rgba(0,0,0,0.05))'
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <Skeleton variant="text" width={90} height={16} animation="wave" />
                            <Skeleton variant="text" width={50} height={28} animation="wave" />
                        </div>
                        <Skeleton variant="circular" width={42} height={42} animation="wave" />
                    </div>
                ))}
            </div>

            {/* Filter toolbar skeleton */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                    padding: '8px 0'
                }}
            >
                <Skeleton variant="rounded" width={260} height={40} animation="wave" sx={{ borderRadius: '8px' }} />
                <div style={{ display: 'flex', gap: '8px' }}>
                    <Skeleton variant="rounded" width={110} height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                    <Skeleton variant="rounded" width={110} height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                </div>
            </div>

            {/* Dining Table Cards Grid */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                    gap: '14px',
                    width: '100%'
                }}
            >
                {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                        key={idx}
                        style={{
                            borderRadius: '12px',
                            border: '1px solid var(--border-color, #e5e7eb)',
                            backgroundColor: 'var(--page-color, #ffffff)',
                            padding: '14px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                            boxShadow: 'var(--shadow-sm, 0 1px 3px rgba(0,0,0,0.05))'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <Skeleton variant="circular" width={40} height={40} animation="wave" />
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <Skeleton variant="text" width="60%" height={18} animation="wave" />
                                <Skeleton variant="text" width="40%" height={14} animation="wave" />
                            </div>
                            <Skeleton variant="rounded" width={65} height={22} animation="wave" sx={{ borderRadius: '12px' }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px dashed var(--border-color, #e5e7eb)' }}>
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
