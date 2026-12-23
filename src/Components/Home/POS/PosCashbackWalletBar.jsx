import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import { useLanguage } from "../../../Context/useLanguage";
import "../../../Scss/Home/POS/poscashbackwallet.scss";

const PosCashbackWalletBar = ({
    isCashbackEnabled = false,
    formatPrice,
    walletLookup = null,
}) => {
    const { translations } = useLanguage();
    const matchingRule = walletLookup?.matchingRule || null;

    if (!isCashbackEnabled || !matchingRule) return null;

    return (
        <div className="pos-cashback-wallet-box">
            <div className="pos-cb-header">
                <strong>
                    <AccountBalanceWalletOutlinedIcon fontSize="small" />
                    <span>{translations.cashback}</span>
                </strong>
            </div>

            <div className="pos-cb-section">
                <div className="pos-cb-eligible">
                    {translations.cbcashbackeligible}: {matchingRule.title} (
                    {matchingRule.rewardType === "percentage"
                        ? `${matchingRule.rewardValue}%`
                        : formatPrice(matchingRule.rewardValue)}
                    )
                </div>
            </div>
        </div>
    );
};

export default PosCashbackWalletBar;
