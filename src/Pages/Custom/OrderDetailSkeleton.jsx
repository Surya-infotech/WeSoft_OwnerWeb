import Skeleton from '@mui/material/Skeleton';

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
                <div className="order-header-title" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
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
                <div className="right-buttons" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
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
                    <div
                        key={idx}
                        className="order-info-card"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '12px 14px',
                            borderRadius: '12px',
                            border: '1px solid var(--border-color, #e5e7eb)',
                            backgroundColor: 'var(--page-color, #ffffff)',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                        }}
                    >
                        <Skeleton
                            variant="rounded"
                            width={42}
                            height={42}
                            animation="wave"
                            sx={{ borderRadius: '10px', flexShrink: 0 }}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', minWidth: 0 }}>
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
            <div
                className="dining-seating-card"
                style={{
                    padding: '14px 18px',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color, #e5e7eb)',
                    backgroundColor: 'var(--page-color, #ffffff)',
                    marginBottom: '20px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                }}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <Skeleton
                        variant="text"
                        width={180}
                        height={20}
                        animation="wave"
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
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
            <div className="kot-sections-container" style={{ marginBottom: '24px' }}>
                <div
                    className="kot-section"
                    style={{
                        width: '100%',
                        padding: '16px',
                        borderRadius: '14px',
                        border: '1px solid var(--border-color, #e5e7eb)',
                        backgroundColor: 'var(--page-color, #ffffff)',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                    }}
                >
                    <div
                        className="kot-header-bar"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: '16px',
                            paddingBottom: '12px',
                            borderBottom: '1px solid var(--border-color, #f1f5f9)'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <Skeleton
                                variant="circular"
                                width={32}
                                height={32}
                                animation="wave"
                            />
                        </div>
                    </div>

                    {/* KOT Items Grid */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                            gap: '14px'
                        }}
                    >
                        {Array.from({ length: 2 }).map((_, itemIdx) => (
                            <div
                                key={itemIdx}
                                style={{
                                    padding: '14px',
                                    borderRadius: '10px',
                                    border: '1px solid var(--border-color, #e5e7eb)',
                                    backgroundColor: 'var(--background-color, #f9fafb)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '10px'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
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
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px dashed var(--border-color, #e5e7eb)' }}>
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
            <div
                className="detail-card bill-summary-card"
                style={{
                    padding: '20px',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color, #e5e7eb)',
                    backgroundColor: 'var(--page-color, #ffffff)',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                    maxWidth: '460px',
                    marginLeft: 'auto'
                }}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Skeleton variant="text" width={70} height={18} animation="wave" />
                        <Skeleton variant="text" width={65} height={18} animation="wave" />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Skeleton variant="text" width={55} height={18} animation="wave" />
                        <Skeleton variant="text" width={50} height={18} animation="wave" />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '2px solid var(--border-color, #e5e7eb)' }}>
                        <Skeleton variant="text" width={80} height={24} animation="wave" />
                        <Skeleton variant="text" width={90} height={24} animation="wave" />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OrderDetailSkeleton;
