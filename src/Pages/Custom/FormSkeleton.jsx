import Skeleton from '@mui/material/Skeleton';
import '../../Scss/Pages/Custom/loadingspinner.scss';

/**
 * Reusable form skeleton loader matching input cards and form layouts.
 *
 * @param {number} [fields=6] - Number of input field placeholders to render
 */
const FormSkeleton = ({ fields = 6 }) => {
    return (
        <div className="form-skeleton-wrapper">
            <div className="form-skeleton-grid">
                {Array.from({ length: fields }).map((_, idx) => (
                    <div key={idx} className="form-skeleton-field">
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
            <div className="form-skeleton-actions">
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
