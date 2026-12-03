import Skeleton from '@mui/material/Skeleton';

/**
 * Skeleton placeholder for the KDS / Kitchen Order Ticket (KOT) board.
 * Mirrors the multi-column kitchen status board:
 * - 4 status columns (Open, Confirmed, Running, Ready to Serve)
 * - Order ticket cards with header, table chip, items list, and action button
 */
const KotSkeleton = () => {
    const columns = [
        { label: 'Open', accent: '#16a34a', count: 2 },
        { label: 'Confirmed', accent: '#2563eb', count: 3 },
        { label: 'Running', accent: '#f59e0b', count: 2 },
        { label: 'Ready to Serve', accent: '#10b981', count: 1 },
    ];

    return (
        <div
            className="public-kot-board kot-skeleton-board"
            style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'nowrap',
                alignItems: 'flex-start',
                gap: '14px',
                width: '100%',
                overflowX: 'auto',
                padding: '6px 2px 16px',
                pointerEvents: 'none',
                boxSizing: 'border-box'
            }}
        >
            {columns.map((col, cIdx) => (
                <div
                    key={cIdx}
                    className="public-kot-column"
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        flex: '0 0 auto',
                        width: 'min(82vw, 300px)',
                        minWidth: '260px',
                        maxWidth: '320px',
                        boxSizing: 'border-box',
                        backgroundColor: 'var(--background-color, #f9fafb)',
                        borderRadius: '14px',
                        padding: '14px 12px',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        borderLeft: `4px solid ${col.accent}`,
                        boxShadow: 'var(--shadow-sm, 0 1px 3px rgba(0,0,0,0.06))',
                        gap: '12px'
                    }}
                >
                    {/* Column Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Skeleton
                            variant="rounded"
                            width={110}
                            height={24}
                            animation="wave"
                            sx={{ borderRadius: '6px' }}
                        />
                        <Skeleton
                            variant="circular"
                            width={26}
                            height={26}
                            animation="wave"
                        />
                    </div>

                    {/* Order Ticket Cards */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {Array.from({ length: col.count }).map((_, kIdx) => (
                            <div
                                key={kIdx}
                                style={{
                                    backgroundColor: 'var(--page-color, #ffffff)',
                                    borderRadius: '10px',
                                    border: '1px solid var(--border-color, #e5e7eb)',
                                    padding: '12px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '8px',
                                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
                                }}
                            >
                                {/* Order Header: Order No + Timer badge */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Skeleton
                                        variant="rounded"
                                        width={75}
                                        height={20}
                                        animation="wave"
                                        sx={{ borderRadius: '4px' }}
                                    />
                                    <Skeleton
                                        variant="rounded"
                                        width={64}
                                        height={20}
                                        animation="wave"
                                        sx={{ borderRadius: '12px' }}
                                    />
                                </div>

                                {/* Table chip & Order type chip */}
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <Skeleton
                                        variant="rounded"
                                        width={56}
                                        height={18}
                                        animation="wave"
                                        sx={{ borderRadius: '4px' }}
                                    />
                                    <Skeleton
                                        variant="rounded"
                                        width={68}
                                        height={18}
                                        animation="wave"
                                        sx={{ borderRadius: '4px' }}
                                    />
                                </div>

                                {/* Item List Lines */}
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '5px',
                                        paddingTop: '6px',
                                        borderTop: '1px dashed var(--border-color, #e5e7eb)'
                                    }}
                                >
                                    <Skeleton variant="text" width="90%" height={16} animation="wave" />
                                    <Skeleton variant="text" width="75%" height={16} animation="wave" />
                                    {kIdx % 2 === 0 && <Skeleton variant="text" width="60%" height={16} animation="wave" />}
                                </div>

                                {/* Action Button */}
                                <Skeleton
                                    variant="rounded"
                                    width="100%"
                                    height={34}
                                    animation="wave"
                                    sx={{ borderRadius: '6px', marginTop: '4px' }}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
};

export default KotSkeleton;
