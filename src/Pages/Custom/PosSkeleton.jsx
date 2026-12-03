import Skeleton from '@mui/material/Skeleton';

/**
 * Skeleton placeholder for the POS ordering terminal.
 * Mirrors the POS workspace layout:
 * - Left: Category filter pills rail + responsive item cards grid
 * - Right: Billing / Cart checkout panel
 */
const PosSkeleton = () => {
    return (
        <div
            className="pos-workspace pos-skeleton-workspace"
            style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'stretch',
                gap: '14px',
                width: '100%',
                minHeight: '520px',
                pointerEvents: 'none',
                boxSizing: 'border-box'
            }}
        >
            {/* Left side: Category Rail & Items Grid */}
            <div
                className="pos-workspace-left"
                style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                }}
            >
                {/* Category Pills Rail */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        overflowX: 'hidden',
                        paddingBottom: '4px',
                        width: '100%'
                    }}
                >
                    <Skeleton
                        variant="rounded"
                        width={130}
                        height={38}
                        animation="wave"
                        sx={{ borderRadius: '20px', flexShrink: 0 }}
                    />
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <Skeleton
                            key={idx}
                            variant="rounded"
                            width={100}
                            height={38}
                            animation="wave"
                            sx={{ borderRadius: '20px', flexShrink: 0 }}
                        />
                    ))}
                </div>

                {/* Items Grid */}
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                        gap: '12px',
                        width: '100%',
                        minWidth: 0
                    }}
                >
                    {Array.from({ length: 9 }).map((_, idx) => (
                        <div
                            key={idx}
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '10px',
                                padding: '8px 10px',
                                border: '1px solid var(--border-color, #e5e7eb)',
                                borderRadius: '10px',
                                backgroundColor: 'var(--page-color, #ffffff)',
                                boxSizing: 'border-box'
                            }}
                        >
                            <Skeleton
                                variant="rounded"
                                width={64}
                                height={64}
                                animation="wave"
                                sx={{ borderRadius: '8px', flexShrink: 0 }}
                            />
                            <div
                                style={{
                                    flex: 1,
                                    minWidth: 0,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '6px',
                                    paddingTop: '2px'
                                }}
                            >
                                <Skeleton variant="text" width="85%" height={16} animation="wave" />
                                <Skeleton variant="text" width="55%" height={14} animation="wave" />
                                <Skeleton
                                    variant="rounded"
                                    width={54}
                                    height={20}
                                    animation="wave"
                                    sx={{ borderRadius: '4px', marginTop: '2px' }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Right side: Cart & Billing Panel */}
            <div
                className="pos-workspace-right"
                style={{
                    flex: '0 0 min(100%, 320px)',
                    width: 'min(100%, 320px)',
                    maxWidth: '360px',
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    padding: '16px',
                    border: '1px solid var(--border-color, #e5e7eb)',
                    borderRadius: '12px',
                    backgroundColor: 'var(--page-color, #ffffff)',
                    boxSizing: 'border-box'
                }}
            >
                {/* Order Type Pills */}
                <div style={{ display: 'flex', gap: '8px' }}>
                    <Skeleton variant="rounded" width="50%" height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                    <Skeleton variant="rounded" width="50%" height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                </div>

                {/* Customer Phone Input Placeholder */}
                <Skeleton variant="rounded" width="100%" height={40} animation="wave" sx={{ borderRadius: '8px' }} />

                {/* Cart Items List Placeholders */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        flex: 1,
                        minHeight: '140px',
                        padding: '8px 0'
                    }}
                >
                    <Skeleton variant="rounded" width="100%" height={48} animation="wave" sx={{ borderRadius: '8px' }} />
                    <Skeleton variant="rounded" width="100%" height={48} animation="wave" sx={{ borderRadius: '8px' }} />
                </div>

                {/* Bill Breakdown */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        paddingTop: '10px',
                        borderTop: '1px dashed var(--border-color, #e5e7eb)'
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Skeleton variant="text" width={70} height={16} animation="wave" />
                        <Skeleton variant="text" width={50} height={16} animation="wave" />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Skeleton variant="text" width={90} height={20} animation="wave" />
                        <Skeleton variant="text" width={60} height={20} animation="wave" />
                    </div>
                </div>

                {/* Checkout Button */}
                <Skeleton
                    variant="rounded"
                    width="100%"
                    height={44}
                    animation="wave"
                    sx={{ borderRadius: '8px', marginTop: '4px' }}
                />
            </div>
        </div>
    );
};

export default PosSkeleton;
