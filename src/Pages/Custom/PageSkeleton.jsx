import Skeleton from '@mui/material/Skeleton';
import TableSkeleton from './TableSkeleton';
import FormSkeleton from './FormSkeleton';
import DetailSkeleton from './DetailSkeleton';

/**
 * Full page skeleton matching the standard SavoryOps page layout:
 * - Outer page margins (margin: 15px 2% 80px 2%)
 * - Page heading bullet + title shimmer
 * - White rounded card container (border-radius: 16px, shadow, padding)
 * - Top header toolbar (Search input + Filter dropdown + Action buttons)
 * - Content skeleton (Table, Form, or Detail)
 */
const PageSkeleton = ({
    type = 'table',
    columns = 5,
    rows = 7,
    hasAvatar = false,
    hasFilter = true,
    hasAction = true,
    fields = 6
}) => {
    return (
        <div
            className="page-skeleton-container"
            style={{
                width: '96%',
                marginLeft: '2%',
                marginRight: '2%',
                marginTop: '15px',
                marginBottom: '80px',
                boxSizing: 'border-box'
            }}
        >
            {/* Page Heading Placeholder (bullet dot + title) */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginLeft: '20px',
                    marginBottom: '16px'
                }}
            >
                <Skeleton
                    animation="wave"
                    variant="circular"
                    width={9}
                    height={9}
                    sx={{ bgcolor: 'var(--primary-color, #22c55e)' }}
                />
                <Skeleton
                    animation="wave"
                    variant="text"
                    width={150}
                    height={28}
                    sx={{ borderRadius: '6px' }}
                />
            </div>

            {/* White Rounded Card Container */}
            <div
                style={{
                    backgroundColor: 'var(--page-color, #ffffff)',
                    borderRadius: 'var(--radius-lg, 16px)',
                    boxShadow: 'var(--shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.06))',
                    padding: '25px',
                    border: '1px solid var(--border-color, #e5e7eb)',
                    boxSizing: 'border-box'
                }}
            >
                {type === 'table' && (
                    <>
                        {/* Header Action Toolbar (Search bar + Filter + Buttons) */}
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '14px',
                                marginBottom: '22px'
                            }}
                        >
                            {/* Left: Search Bar & optional filter */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 280px', maxWidth: '520px' }}>
                                <Skeleton
                                    animation="wave"
                                    variant="rounded"
                                    width="100%"
                                    height={40}
                                    sx={{ borderRadius: '8px', maxWidth: '280px' }}
                                />
                                {hasFilter && (
                                    <Skeleton
                                        animation="wave"
                                        variant="rounded"
                                        width={140}
                                        height={40}
                                        sx={{ borderRadius: '8px' }}
                                    />
                                )}
                            </div>

                            {/* Right: Action Buttons (Add New + Export) */}
                            {hasAction && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <Skeleton
                                        animation="wave"
                                        variant="rounded"
                                        width={105}
                                        height={40}
                                        sx={{ borderRadius: '8px' }}
                                    />
                                    <Skeleton
                                        animation="wave"
                                        variant="rounded"
                                        width={42}
                                        height={40}
                                        sx={{ borderRadius: '8px' }}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Data Table Skeleton */}
                        <TableSkeleton columns={columns} rows={rows} hasAvatar={hasAvatar} />
                    </>
                )}

                {type === 'form' && <FormSkeleton fields={fields} />}

                {type === 'detail' && <DetailSkeleton />}
            </div>
        </div>
    );
};

export default PageSkeleton;
