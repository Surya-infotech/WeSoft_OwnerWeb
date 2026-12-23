import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import CurrencyExchangeIcon from '@mui/icons-material/CurrencyExchange';
import MoneyOffIcon from '@mui/icons-material/MoneyOff';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import '../../../Scss/Report/ReservationAnalyticsReport/reservationdepositssummary.scss';

const ReservationDepositsSummaryBlock = ({ summary, currencyDetails = {}, translations = {} }) => {
    if (!summary) return null;

    const fmt = (amount) =>
        formatCurrencyFromDetails(Number(amount || 0), currencyDetails, reportTableCurrencyOptions);

    return (
        <div className="reservation-deposits-summary-block">
            <div className="rds-header-row">
                <h4>
                    <AccountBalanceWalletIcon fontSize="small" />
                    <span>{translations.reservationdepositsrefundssummary}</span>
                </h4>
                {Number(summary.failedRefundsCount || 0) > 0 && (
                    <span className="rds-failed-pill">
                        {summary.failedRefundsCount} {translations.failedrefundslabel} ({fmt(summary.failedRefundsTotal)}) {translations.pendingretry}
                    </span>
                )}
            </div>

            <div className="rds-cards-grid">
                {/* 1. Deposits Collected */}
                <div className="rds-card collected">
                    <div className="rds-card-top">
                        <div className="rds-icon-wrap">
                            <AccountBalanceWalletIcon fontSize="small" />
                        </div>
                        <div className="rds-card-titles">
                            <span className="rds-label">{translations.depositscollected}</span>
                            <strong className="rds-total">
                                {fmt(summary.collectedTotal)} <small>({summary.collectedCount ?? 0})</small>
                            </strong>
                        </div>
                    </div>
                    <div className="rds-split-rows">
                        <div className="rds-split-row">
                            <span>{translations.onlinegateways}</span>
                            <strong>{fmt(summary.collectedOnlineTotal)} ({summary.collectedOnlineCount ?? 0})</strong>
                        </div>
                        <div className="rds-split-row">
                            <span>{translations.deskcashcard}</span>
                            <strong>{fmt(summary.collectedDeskTotal)} ({summary.collectedDeskCount ?? 0})</strong>
                        </div>
                    </div>
                </div>

                {/* 2. Applied to POS Bills */}
                <div className="rds-card applied">
                    <div className="rds-card-top">
                        <div className="rds-icon-wrap">
                            <PointOfSaleIcon fontSize="small" />
                        </div>
                        <div className="rds-card-titles">
                            <span className="rds-label">{translations.appliedtoposbills}</span>
                            <strong className="rds-total">
                                {fmt(summary.appliedToBillsTotal)} <small>({summary.appliedToBillsCount ?? 0})</small>
                            </strong>
                        </div>
                    </div>
                    <div className="rds-split-rows">
                        <div className="rds-split-row">
                            <span>{translations.settleddiningbills}</span>
                            <strong>{summary.appliedToBillsCount ?? 0} {translations.bookings}</strong>
                        </div>
                        <div className="rds-split-row">
                            <span>{translations.pendingcollection}</span>
                            <strong>{fmt(summary.pendingPaymentTotal)} ({summary.pendingPaymentCount ?? 0})</strong>
                        </div>
                    </div>
                </div>

                {/* 3. Refunds Issued */}
                <div className="rds-card refunded">
                    <div className="rds-card-top">
                        <div className="rds-icon-wrap">
                            <CurrencyExchangeIcon fontSize="small" />
                        </div>
                        <div className="rds-card-titles">
                            <span className="rds-label">{translations.refundsissued}</span>
                            <strong className="rds-total">
                                {fmt(summary.refundsTotal)} <small>({summary.refundsCount ?? 0})</small>
                            </strong>
                        </div>
                    </div>
                    <div className="rds-split-rows">
                        <div className="rds-split-row">
                            <span>{translations.autopolicy}</span>
                            <strong>{fmt(summary.refundsAutoPolicyTotal)} ({summary.refundsAutoPolicyCount ?? 0})</strong>
                        </div>
                        <div className="rds-split-row">
                            <span>{translations.manageroverride}</span>
                            <strong>{fmt(summary.refundsManagerOverrideTotal)} ({summary.refundsManagerOverrideCount ?? 0})</strong>
                        </div>
                    </div>
                </div>

                {/* 4. Forfeited Revenue */}
                <div className="rds-card forfeited">
                    <div className="rds-card-top">
                        <div className="rds-icon-wrap">
                            <MoneyOffIcon fontSize="small" />
                        </div>
                        <div className="rds-card-titles">
                            <span className="rds-label">{translations.forfeitedrevenue}</span>
                            <strong className="rds-total">
                                {fmt(summary.forfeitedTotal)} <small>({summary.forfeitedCount ?? 0})</small>
                            </strong>
                        </div>
                    </div>
                    <div className="rds-split-rows">
                        <div className="rds-split-row">
                            <span>{translations.noshows}</span>
                            <strong>{fmt(summary.forfeitedNoShowTotal)} ({summary.forfeitedNoShowCount ?? 0})</strong>
                        </div>
                        <div className="rds-split-row">
                            <span>{translations.latecancellations}</span>
                            <strong>{fmt(summary.forfeitedLateCancelTotal)} ({summary.forfeitedLateCancelCount ?? 0})</strong>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReservationDepositsSummaryBlock;
