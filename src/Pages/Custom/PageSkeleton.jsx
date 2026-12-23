import Skeleton from '@mui/material/Skeleton';
import TableSkeleton from './TableSkeleton';
import FormSkeleton from './FormSkeleton';
import DetailSkeleton from './DetailSkeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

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
        <div className="page-skeleton-container">
            {/* Page Heading Placeholder (bullet dot + title) */}
            <div className="page-skeleton-heading">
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
            <div className="page-skeleton-card">
                {type === 'table' && (
                    <>
                        {/* Header Action Toolbar (Search bar + Filter + Buttons) */}
                        <div className="page-skeleton-toolbar">
                            {/* Left: Search Bar & optional filter */}
                            <div className="page-skeleton-search-group">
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
                                <div className="page-skeleton-actions">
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
