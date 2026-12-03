import Skeleton from '@mui/material/Skeleton';

/**
 * Reusable form skeleton loader matching input cards and form layouts.
 *
 * @param {number} [fields=6] - Number of input field placeholders to render
 */
const FormSkeleton = ({ fields = 6 }) => {
    return (
        <div className="form-skeleton-wrapper" style={{ width: '100%', padding: '16px 0' }}>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '24px',
                    marginBottom: '28px'
                }}
            >
                {Array.from({ length: fields }).map((_, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <Skeleton
                            animation="wave"
                            variant="text"
                            width="35%"
                            height={20}
                        />
                        <Skeleton
                            animation="wave"
                            variant="rounded"
                            height={44}
                            sx={{ borderRadius: '8px' }}
                        />
                    </div>
                ))}
            </div>
            <div style={{ display: 'flex', gap: '14px', marginTop: '24px' }}>
                <Skeleton
                    animation="wave"
                    variant="rounded"
                    width={130}
                    height={42}
                    sx={{ borderRadius: '8px' }}
                />
                <Skeleton
                    animation="wave"
                    variant="rounded"
                    width={100}
                    height={42}
                    sx={{ borderRadius: '8px' }}
                />
            </div>
        </div>
    );
};

export default FormSkeleton;
