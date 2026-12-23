import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * High-fidelity Skeleton loader for the Order Detail view matching:
 * - Order header (Order # title + type badge + action buttons)
 * - 8-card responsive info grid (Branch, Business, Customer, Employee, Payment, Order Status, Payment Status, Order Date)
 * - Seating / Table section
 * - KOT section with item cards
 * - Billing summary card
 */
const OrderDetailSkeleton = () => {
    return (
        <div className="orderdetail-card orderdetail-skeleton">
            {/* Header Row: Title & Action Buttons */}
            <div className="order-header-row">
                <div className="order-header-title">
                    <Skeleton
                        variant="rounded"
                        width={120}
                        height={32}
                        animation="wave"
                        sx={{ borderRadius: '6px' }}
                    />
                    <Skeleton
                        variant="rounded"
                        width={80}
                        height={24}
                        animation="wave"
                        sx={{ borderRadius: '20px' }}
                    />
                </div>
                <div className="right-buttons">
                    <Skeleton
                        variant="rounded"
                        width={150}
                        height={38}
                        animation="wave"
                        sx={{ borderRadius: '8px' }}
                    />
                    <Skeleton
                        variant="rounded"
                        width={110}
                        height={38}
                        animation="wave"
                        sx={{ borderRadius: '8px' }}
                    />
                </div>
            </div>

            {/* 8-Card Info Grid */}
            <div className="order-info-grid">
                {Array.from({ length: 8 }).map((_, idx) => (
                    <div key={idx} className="order-info-card">
                        <Skeleton
                            variant="rounded"
                            width={42}
                            height={42}
                            animation="wave"
                            sx={{ borderRadius: '10px', flexShrink: 0 }}
                        />
                        <div className="order-info-card-text">
                            <Skeleton
                                variant="text"
                                width={`${Math.floor(65 + (idx % 3) * 12)}%`}
                                height={20}
                                animation="wave"
                                sx={{ borderRadius: '4px' }}
                            />
                        </div>
                    </div>
                ))}
            </div>

            {/* Seating / Table Area Card */}
            <div className="dining-seating-card">
                <div className="od-skel-stack">
                    <Skeleton
                        variant="text"
                        width={180}
                        height={20}
                        animation="wave"
                    />
                    <div className="od-skel-row-sm">
                        <Skeleton
                            variant="rounded"
                            width={90}
                            height={28}
                            animation="wave"
                            sx={{ borderRadius: '14px' }}
                        />
                    </div>
                </div>
            </div>

            {/* KOT Section */}
            <div className="kot-sections-container">
                <div className="kot-section">
                    <div className="kot-header-bar">
                        <div className="od-skel-group">
                            <Skeleton
                                variant="rounded"
                                width={85}
                                height={26}
                                animation="wave"
                                sx={{ borderRadius: '6px' }}
                            />
                            <Skeleton
                                variant="rounded"
                                width={150}
                                height={22}
                                animation="wave"
                                sx={{ borderRadius: '12px' }}
                            />
                        </div>
                        <div className="od-skel-group-sm">
                            <Skeleton
                                variant="circular"
                                width={32}
                                height={32}
                                animation="wave"
                            />
                        </div>
                    </div>

                    {/* KOT Items Grid */}
                    <div className="od-skel-items-grid">
                        {Array.from({ length: 2 }).map((_, itemIdx) => (
                            <div key={itemIdx} className="od-skel-item-card">
                                <div className="od-skel-between">
                                    <div className="od-skel-item-lead">
                                        <Skeleton
                                            variant="rounded"
                                            width={16}
                                            height={16}
                                            animation="wave"
                                            sx={{ borderRadius: '3px', flexShrink: 0 }}
                                        />
                                        <Skeleton
                                            variant="text"
                                            width="65%"
                                            height={20}
                                            animation="wave"
                                        />
                                    </div>
                                    <Skeleton
                                        variant="rounded"
                                        width={70}
                                        height={22}
                                        animation="wave"
                                        sx={{ borderRadius: '12px' }}
                                    />
                                </div>
                                <div className="od-skel-item-foot">
                                    <Skeleton
                                        variant="text"
                                        width={60}
                                        height={16}
                                        animation="wave"
                                    />
                                    <Skeleton
                                        variant="text"
                                        width={75}
                                        height={18}
                                        animation="wave"
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bill Summary Section */}
            <div className="detail-card bill-summary-card">
                <div className="od-skel-bill-stack">
                    <div className="od-skel-between">
                        <Skeleton variant="text" width={70} height={18} animation="wave" />
                        <Skeleton variant="text" width={65} height={18} animation="wave" />
                    </div>
                    <div className="od-skel-between">
                        <Skeleton variant="text" width={55} height={18} animation="wave" />
                        <Skeleton variant="text" width={50} height={18} animation="wave" />
                    </div>
                    <div className="od-skel-bill-total">
                        <Skeleton variant="text" width={80} height={24} animation="wave" />
                        <Skeleton variant="text" width={90} height={24} animation="wave" />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OrderDetailSkeleton;
