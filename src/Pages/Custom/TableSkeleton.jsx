import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * Reusable table skeleton loader with pulsing row placeholders matching data table structures.
 *
 * @param {number} [columns=4] - Number of columns to render in the skeleton table
 * @param {number} [rows=6] - Number of placeholder rows
 * @param {boolean} [hasAvatar=false] - Whether the first column displays an avatar + name combination
 * @param {string[]} [columnWidths] - Optional array of custom percentage or pixel widths for columns
 */
const TableSkeleton = ({
    columns = 4,
    rows = 6,
    hasAvatar = false,
    columnWidths = []
}) => {
    return (
        <div className="tablediv table-skeleton-wrapper">
            <table className="table">
                <thead>
                    <tr>
                        {Array.from({ length: columns }).map((_, colIndex) => (
                            <th
                                key={colIndex}
                                style={columnWidths[colIndex] ? { width: columnWidths[colIndex] } : undefined}
                            >
                                <Skeleton
                                    animation="wave"
                                    variant="rounded"
                                    width={colIndex === 0 ? '55%' : '75%'}
                                    height={20}
                                    sx={{
                                        bgcolor: 'rgba(255, 255, 255, 0.45)',
                                        borderRadius: '4px'
                                    }}
                                />
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: rows }).map((_, rowIndex) => (
                        <tr key={rowIndex}>
                            {Array.from({ length: columns }).map((_, colIndex) => (
                                <td key={colIndex}>
                                    {colIndex === 0 && hasAvatar ? (
                                        <div className="table-skeleton-avatar-cell">
                                            <Skeleton
                                                animation="wave"
                                                variant="circular"
                                                width={38}
                                                height={38}
                                                sx={{ flexShrink: 0 }}
                                            />
                                            <div className="table-skeleton-avatar-lines">
                                                <Skeleton
                                                    animation="wave"
                                                    variant="text"
                                                    width="65%"
                                                    height={20}
                                                />
                                                <Skeleton
                                                    animation="wave"
                                                    variant="text"
                                                    width="40%"
                                                    height={16}
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <Skeleton
                                            animation="wave"
                                            variant="rounded"
                                            width={colIndex === columns - 1 ? '45%' : '80%'}
                                            height={22}
                                            sx={{ borderRadius: '6px' }}
                                        />
                                    )}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default TableSkeleton;
