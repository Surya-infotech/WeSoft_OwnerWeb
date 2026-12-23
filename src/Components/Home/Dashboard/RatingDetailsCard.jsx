import StarRoundedIcon from '@mui/icons-material/StarRounded';
import ThumbUpAltRoundedIcon from '@mui/icons-material/ThumbUpAltRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { Box, Card, LinearProgress, Rating, Typography } from '@mui/material';
import '../../../Scss/Home/Dashboard/ratingDetailsCard.scss';

const RatingDetailsCard = ({ averageRating, totalReviews, ratingDistribution, translations }) => {

    const getRatingGradient = (star) => {
        switch (star) {
            case 5: return 'linear-gradient(90deg, #10b981 0%, #059669 100%)';
            case 4: return 'linear-gradient(90deg, #84cc16 0%, #65a30d 100%)';
            case 3: return 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)';
            case 2: return 'linear-gradient(90deg, #f97316 0%, #ea580c 100%)';
            case 1: return 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)';
            default: return 'linear-gradient(90deg, #94a3b8 0%, #64748b 100%)';
        }
    };

    const getPercentage = (count) => {
        return totalReviews > 0 ? (count / totalReviews) * 100 : 0;
    };

    const avg = typeof averageRating === 'number' && !isNaN(averageRating) ? averageRating : 0;
    const safeTotal = totalReviews || 0;

    const fiveStarCount = ratingDistribution?.[5] || 0;
    const fourStarCount = ratingDistribution?.[4] || 0;
    const positiveCount = fiveStarCount + fourStarCount;
    const positivePercentage = safeTotal > 0 ? Math.round((positiveCount / safeTotal) * 100) : 0;
    const fiveStarPercentage = safeTotal > 0 ? Math.round((fiveStarCount / safeTotal) * 100) : 0;

    const getSentiment = () => {
        if (avg >= 4.5) return { label: translations?.excellent, tone: 'excellent' };
        if (avg >= 4.0) return { label: translations?.verygood, tone: 'verygood' };
        if (avg >= 3.0) return { label: translations?.good, tone: 'good' };
        if (avg >= 2.0) return { label: translations?.fair, tone: 'fair' };
        return { label: translations?.needsattention, tone: 'needsattention' };
    };

    const sentiment = getSentiment();

    return (
        <Card className="rating-details-card">
            <div className="ratings-header-flex">
                <Typography variant="h6" className="card-title">
                    {translations?.customerrating}
                </Typography>
                {safeTotal > 0 && (
                    <span className="rating-pill-badge">
                        <StarRoundedIcon className="pill-star" />
                        <span>{avg.toFixed(1)}</span>
                    </span>
                )}
            </div>

            <div className="ratings-stacked-layout">
                {/* Hero Score Banner directly above the 5★ distribution bar */}
                <div className="average-rating-hero-banner">
                    <div className="hero-score-group">
                        <div className="score-number-row">
                            <span className="average-rating-number">{avg.toFixed(1)}</span>
                            <span className="hero-score-max">/ 5</span>
                        </div>
                        {safeTotal > 0 && (
                            <span 
                                className={`hero-sentiment-badge ${sentiment.tone}`}
                            >
                                {sentiment.label}
                            </span>
                        )}
                    </div>

                    <div className="hero-stars-group">
                        <Rating
                            value={avg}
                            precision={0.1}
                            readOnly
                            size="medium"
                            className="hero-stars"
                            emptyIcon={<StarRoundedIcon fontSize="inherit" className="star-empty" />}
                            icon={<StarRoundedIcon fontSize="inherit" className="star-filled" />}
                        />

                        <Typography variant="body2" className="hero-reviews-count">
                            {safeTotal > 0
                                ? `${safeTotal} ${safeTotal === 1 ? translations?.review : translations?.reviews}`
                                : translations?.noreviewsyet}
                        </Typography>
                    </div>
                </div>

                {/* Rating Distribution Bars (5★ to 1★) */}
                <Box className="rating-distribution">
                    {[5, 4, 3, 2, 1].map((star) => {
                        const count = ratingDistribution?.[star] || 0;
                        const percentage = getPercentage(count);
                        return (
                            <Box key={star} className="rating-bar-row">
                                <div className="star-label">
                                    <span className="star-num">{star}</span>
                                    <StarRoundedIcon className="star-icon" />
                                </div>
                                <div className="progress-bar-wrapper">
                                    <LinearProgress
                                        variant="determinate"
                                        value={percentage}
                                        className="progress-bar"
                                        sx={{
                                            height: '10px',
                                            borderRadius: '999px',
                                            backgroundColor: 'color-mix(in srgb, var(--border-color) 45%, transparent) !important',
                                            '& .MuiLinearProgress-bar': {
                                                borderRadius: '999px',
                                                background: getRatingGradient(star),
                                            }
                                        }}
                                    />
                                </div>
                                <div className="rating-count-wrap">
                                    <span className="rating-count-num">{count}</span>
                                    <span className="rating-count-pct">({Math.round(percentage)}%)</span>
                                </div>
                            </Box>
                        );
                    })}
                </Box>

                {/* Bottom Insights Strip to balance height & eliminate void */}
                {safeTotal > 0 && (
                    <div className="rating-insights-grid">
                        <div className="insight-chip positive-chip">
                            <div className="insight-icon-circle positive">
                                <ThumbUpAltRoundedIcon className="insight-icon" />
                            </div>
                            <div className="insight-text-group">
                                <span className="insight-value">{positivePercentage}%</span>
                                <span className="insight-label">
                                    {translations?.positivefeedback}
                                </span>
                            </div>
                        </div>

                        <div className="insight-chip top-chip">
                            <div className="insight-icon-circle top">
                                <AutoAwesomeRoundedIcon className="insight-icon" />
                            </div>
                            <div className="insight-text-group">
                                <span className="insight-value">{fiveStarPercentage}%</span>
                                <span className="insight-label">
                                    {translations?.toprated}
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </Card>
    );
};

export default RatingDetailsCard;