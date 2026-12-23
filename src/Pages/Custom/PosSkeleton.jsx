import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * Skeleton placeholder for the POS ordering terminal.
 * Mirrors the POS workspace layout:
 * - Left: Category filter pills rail + responsive item cards grid
 * - Right: Billing / Cart checkout panel
 */
const PosSkeleton = () => {
    return (
        <div className="pos-workspace pos-skeleton-workspace">
            {/* Left side: Category Rail & Items Grid */}
            <div className="pos-workspace-left">
                {/* Category Pills Rail */}
                <div className="pos-skel-cats">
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
                <div className="pos-skel-items-grid">
                    {Array.from({ length: 9 }).map((_, idx) => (
                        <div key={idx} className="pos-skel-item-card">
                            <Skeleton
                                variant="rounded"
                                width={64}
                                height={64}
                                animation="wave"
                                sx={{ borderRadius: '8px', flexShrink: 0 }}
                            />
                            <div className="pos-skel-item-meta">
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
            <div className="pos-workspace-right">
                {/* Order Type Pills */}
                <div className="pos-skel-order-types">
                    <Skeleton variant="rounded" width="50%" height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                    <Skeleton variant="rounded" width="50%" height={36} animation="wave" sx={{ borderRadius: '8px' }} />
                </div>

                {/* Customer Phone Input Placeholder */}
                <Skeleton variant="rounded" width="100%" height={40} animation="wave" sx={{ borderRadius: '8px' }} />

                {/* Cart Items List Placeholders */}
                <div className="pos-skel-cart-list">
                    <Skeleton variant="rounded" width="100%" height={48} animation="wave" sx={{ borderRadius: '8px' }} />
                    <Skeleton variant="rounded" width="100%" height={48} animation="wave" sx={{ borderRadius: '8px' }} />
                </div>

                {/* Bill Breakdown */}
                <div className="pos-skel-bill-box">
                    <div className="pos-skel-bill-row">
                        <Skeleton variant="text" width={70} height={16} animation="wave" />
                        <Skeleton variant="text" width={50} height={16} animation="wave" />
                    </div>
                    <div className="pos-skel-bill-row">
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
