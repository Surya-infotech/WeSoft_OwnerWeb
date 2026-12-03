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
        <div
            className="tablediv table-skeleton-wrapper"
            style={{
                width: '100%',
                overflowX: 'auto',
                borderRadius: '12px',
                border: '1px solid var(--border-color, #e5e7eb)',
                backgroundColor: '#ffffff',
                marginBottom: 0
            }}
        >
            <table
                className="table"
                style={{
                    width: '100%',
                    minWidth: '100%',
                    borderCollapse: 'separate',
                    borderSpacing: 0,
                    marginBottom: 0
                }}
            >
                <thead>
                    <tr>
                        {Array.from({ length: columns }).map((_, colIndex) => (
                            <th
                                key={colIndex}
                                style={{
                                    padding: '14px 16px',
                                    borderBottom: '1px solid var(--border-color, #e5e7eb)',
                                    width: columnWidths[colIndex] || 'auto',
                                    borderTopLeftRadius: colIndex === 0 ? '11px' : 0,
                                    borderTopRightRadius: colIndex === columns - 1 ? '11px' : 0,
                                    verticalAlign: 'middle'
                                }}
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
                        <tr
                            key={rowIndex}
                            style={{
                                borderBottom: '1px solid var(--border-color, #f3f4f6)',
                                backgroundColor: rowIndex % 2 === 1 ? 'rgba(0, 0, 0, 0.015)' : '#ffffff',
                                transition: 'background-color 0.2s ease'
                            }}
                        >
                            {Array.from({ length: columns }).map((_, colIndex) => (
                                <td
                                    key={colIndex}
                                    style={{
                                        padding: '14px 16px',
                                        verticalAlign: 'middle',
                                        borderBottom: '1px solid var(--border-color, #f3f4f6)'
                                    }}
                                >
                                    {colIndex === 0 && hasAvatar ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <Skeleton
                                                animation="wave"
                                                variant="circular"
                                                width={38}
                                                height={38}
                                                sx={{ flexShrink: 0 }}
                                            />
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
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
