import LocationOnIcon from '@mui/icons-material/LocationOn';
import StorefrontIcon from '@mui/icons-material/Storefront';
import { useMemo } from 'react';
import { useLanguage } from '../../../Context/useLanguage';
import { getChannelOptions, getOrderTypeOptions } from '../../../utils/couponFormUtils';
import '../../../Scss/Pages/Custom/deletemodal.scss';

const CouponDetailModal = ({ open, onClose, coupon }) => {
    const { translations } = useLanguage();

    const channelLabelMap = useMemo(
        () => new Map(getChannelOptions(translations).map((item) => [item.id, item.label])),
        [translations]
    );
    const orderTypeLabelMap = useMemo(
        () => new Map(getOrderTypeOptions(translations).map((item) => [item.id, item.label])),
        [translations]
    );

    if (!open || !coupon) return null;

    const branchNames = (coupon.branchDetails || []).map((b) => b.branchname).filter(Boolean);
    const branchesDisplay =
        coupon.couponLevel === 'branch'
            ? (branchNames.join(', ') || `${(coupon.branchids || []).length} ${translations.Branches}`)
            : translations.allbranches;

    const channelsDisplay =
        Array.isArray(coupon.channels) && coupon.channels.length > 0
            ? coupon.channels.map((ch) => channelLabelMap.get(ch) || ch).join(', ')
            : (translations.allchannels || translations.all);

    const orderTypesDisplay =
        Array.isArray(coupon.ordertypes) && coupon.ordertypes.length > 0
            ? coupon.ordertypes.map((ot) => orderTypeLabelMap.get(ot) || ot).join(', ')
            : translations.all;

    const usageDisplay =
        coupon.usageLimitType === 'limited'
            ? `${coupon.usedCount || 0} / ${coupon.usageLimit} (${translations.limited})`
            : `${coupon.usedCount || 0} / ${translations.unlimited}`;

    return (
        <>
            <div className="modal fade show coupon-detail-modal" tabIndex="-1" onClick={onClose}>
                <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">{translations.coupondetails}</h5>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                aria-label={translations.close}
                            />
                        </div>

                        <div className="modal-body coupon-detail-body">
                            <div className="detail-hero-card">
                                <div className="detail-hero-info">
                                    <span className="coupon-code-pill">{coupon.couponcode}</span>
                                    <h4 className="detail-coupon-name">{coupon.couponname || '-'}</h4>
                                </div>
                            </div>

                            <div className="detail-grid">
                                <div className="detail-item">
                                    <span className="detail-label">{translations.couponscope}</span>
                                    <span className="detail-value">
                                        <span className={`coupon-scope-badge ${coupon.couponLevel === 'branch' ? 'branch' : 'business'}`}>
                                            {coupon.couponLevel === 'branch' ? <LocationOnIcon /> : <StorefrontIcon />}
                                            <span>
                                                {coupon.couponLevel === 'branch'
                                                    ? translations.branchlevel
                                                    : translations.businesslevel}
                                            </span>
                                        </span>
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.businessname}</span>
                                    <span className="detail-value">{coupon.businessname || '-'}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.Branches}</span>
                                    <span className="detail-value">{branchesDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.discounttype}</span>
                                    <span className="detail-value">
                                        {coupon.discounttype === 'percentage'
                                            ? translations.percentage
                                            : translations.fixed}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.discountvalue}</span>
                                    <span className="detail-value discount-value-highlight">
                                        {coupon.discounttype === 'percentage'
                                            ? `${coupon.discountvalue}%`
                                            : coupon.discountvalue}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.maxdiscount}</span>
                                    <span className="detail-value">
                                        {coupon.discounttype === 'percentage' && Number(coupon.maxdiscountamount) > 0
                                            ? coupon.maxdiscountamount
                                            : '-'}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.minorderamount}</span>
                                    <span className="detail-value">
                                        {Number(coupon.minorderamount) > 0 ? coupon.minorderamount : '-'}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.couponusage}</span>
                                    <span className="detail-value">{usageDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.startdate}</span>
                                    <span className="detail-value">{coupon.startDateFormatted || coupon.startDate || '-'}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.enddate}</span>
                                    <span className="detail-value">{coupon.endDateFormatted || coupon.endDate || '-'}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.percustomerlimit}</span>
                                    <span className="detail-value">
                                        {Number(coupon.perCustomerLimit) > 0
                                            ? coupon.perCustomerLimit
                                            : translations.unlimited}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.channels}</span>
                                    <span className="detail-value">{channelsDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.ordertypes}</span>
                                    <span className="detail-value">{orderTypesDisplay}</span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.showonfrontend}</span>
                                    <span className="detail-value">
                                        {coupon.showOnFrontend ? translations.active : translations.inactive}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.status}</span>
                                    <span className="detail-value">
                                        {coupon.status ? translations.active : translations.inactive}
                                    </span>
                                </div>

                                <div className="detail-item">
                                    <span className="detail-label">{translations.createdat}</span>
                                    <span className="detail-value">{coupon.createdAtFormatted || coupon.createdAt || '-'}</span>
                                </div>
                            </div>

                            <div className="detail-description-box">
                                <span className="detail-label">{translations.description}</span>
                                <p className="detail-description-text">{coupon.description || '-'}</p>
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary" onClick={onClose}>
                                {translations.close}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show modal-backdrop-top" onClick={onClose}></div>
        </>
    );
};

export default CouponDetailModal;