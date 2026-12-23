import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * Skeleton placeholder for the KDS / Kitchen Order Ticket (KOT) board.
 * Mirrors the multi-column kitchen status board:
 * - 4 status columns (Open, Confirmed, Running, Ready to Serve)
 * - Order ticket cards with header, table chip, items list, and action button
 */
const KotSkeleton = () => {
    const columns = [
        { accentClass: 'accent-green', count: 2 },
        { accentClass: 'accent-blue', count: 3 },
        { accentClass: 'accent-amber', count: 2 },
        { accentClass: 'accent-emerald', count: 1 },
    ];

    return (
        <div className="public-kot-board kot-skeleton-board">
            {columns.map((col, cIdx) => (
                <div
                    key={cIdx}
                    className={`public-kot-column kot-skeleton-column ${col.accentClass}`}
                >
                    {/* Column Header */}
                    <div className="kot-skeleton-col-head">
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
                    <div className="kot-skeleton-list">
                        {Array.from({ length: col.count }).map((_, kIdx) => (
                            <div key={kIdx} className="kot-skeleton-ticket">
                                {/* Order Header: Order No + Timer badge */}
                                <div className="kot-skeleton-ticket-head">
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
                                <div className="kot-skeleton-chips">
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
                                <div className="kot-skeleton-items">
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
