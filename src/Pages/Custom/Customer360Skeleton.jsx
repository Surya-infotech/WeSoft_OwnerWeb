import Skeleton from "@mui/material/Skeleton";
import "../../Scss/Pages/Custom/loadingspinner.scss";

/**
 * Page-matched Skeleton loader for the Customer 360 Profile view:
 * - Horizontal tabs bar (Overview, Preferences & Dishes, Activity Timeline, CRM Notes & Tags)
 * - Hero profile banner (82x82 avatar, name + segment badge, contact lines, Loyalty & Wallet pills)
 * - 5-card KPI summary grid
 * - Guest Snapshot card header + 3-column details grid
 */
const KPI_VARIANTS = ["info", "primary", "info", "warning", "warning"];
const TAB_WIDTHS = [90, 145, 135, 115];

const Customer360Skeleton = () => {
    return (
        <div
            className="tabs-container c360-skeleton-tabs"
            aria-hidden="true"
        >
            {/* Horizontal Tabs Strip */}
            <div className="horizontal-tabs">
                {TAB_WIDTHS.map((width, idx) => (
                    <div
                        key={idx}
                        className={`tab-button ${idx === 0 ? "active" : ""}`}
                    >
                        <Skeleton
                            animation="wave"
                            variant="text"
                            width={width}
                            height={20}
                        />
                    </div>
                ))}
            </div>

            {/* Overview Tab Content Card */}
            <div className="tab-content">
                <div className="tab-content-body">
                    <div className="c360-tab-section">
                        {/* Profile Hero Banner */}
                        <div className="c360-hero-banner">
                            <div className="hero-left">
                                <Skeleton
                                    animation="wave"
                                    variant="rounded"
                                    width={82}
                                    height={82}
                                    sx={{ borderRadius: "var(--radius-md, 10px)", flexShrink: 0 }}
                                />
                                <div className="hero-identity">
                                    <div className="hero-name-row">
                                        <Skeleton animation="wave" variant="text" width={175} height={28} />
                                        <Skeleton
                                            animation="wave"
                                            variant="rounded"
                                            width={60}
                                            height={22}
                                            sx={{ borderRadius: "999px" }}
                                        />
                                    </div>
                                    <div className="hero-contact-row">
                                        <Skeleton animation="wave" variant="text" width={135} height={18} />
                                        <Skeleton animation="wave" variant="text" width={175} height={18} />
                                    </div>
                                    <div className="hero-address">
                                        <Skeleton animation="wave" variant="text" width={220} height={17} />
                                    </div>
                                </div>
                            </div>

                            <div className="hero-right-badges">
                                <div className="wallet-pill wallet-pill--loyalty">
                                    <Skeleton
                                        animation="wave"
                                        variant="rounded"
                                        width={36}
                                        height={36}
                                        sx={{ borderRadius: "10px", flexShrink: 0 }}
                                    />
                                    <div className="wallet-pill-content">
                                        <Skeleton animation="wave" variant="text" width={88} height={13} />
                                        <Skeleton animation="wave" variant="text" width={48} height={22} />
                                    </div>
                                </div>

                                <div className="wallet-pill wallet-pill--wallet">
                                    <Skeleton
                                        animation="wave"
                                        variant="rounded"
                                        width={36}
                                        height={36}
                                        sx={{ borderRadius: "10px", flexShrink: 0 }}
                                    />
                                    <div className="wallet-pill-content">
                                        <Skeleton animation="wave" variant="text" width={96} height={13} />
                                        <Skeleton animation="wave" variant="text" width={62} height={22} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 5-Card KPI Strip */}
                        <div className="kpi-summary-cards">
                            {KPI_VARIANTS.map((variant, idx) => (
                                <div key={idx} className={`kpi-card ${variant}`}>
                                    <div className="kpi-info">
                                        <Skeleton animation="wave" variant="text" width="72%" height={15} />
                                        <Skeleton animation="wave" variant="text" width="54%" height={26} />
                                        <Skeleton animation="wave" variant="text" width="78%" height={14} />
                                    </div>
                                    <Skeleton
                                        animation="wave"
                                        variant="rounded"
                                        width={40}
                                        height={40}
                                        sx={{ borderRadius: "10px", flexShrink: 0 }}
                                    />
                                </div>
                            ))}
                        </div>

                        {/* Guest Snapshot Details Grid */}
                        <div className="c360-overview-snapshot">
                            <div className="snapshot-head">
                                <Skeleton animation="wave" variant="text" width={135} height={22} />
                                <Skeleton
                                    animation="wave"
                                    variant="rounded"
                                    width={122}
                                    height={28}
                                    sx={{ borderRadius: "999px" }}
                                />
                            </div>
                            <div className="details-grid">
                                {Array.from({ length: 3 }).map((_, idx) => (
                                    <div key={idx} className="detail-item">
                                        <Skeleton animation="wave" variant="text" width="52%" height={14} />
                                        <Skeleton animation="wave" variant="text" width="68%" height={20} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Customer360Skeleton;
