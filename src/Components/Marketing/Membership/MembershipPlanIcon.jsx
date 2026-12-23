import BoltIcon from "@mui/icons-material/Bolt";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import DiamondIcon from "@mui/icons-material/Diamond";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import LoyaltyIcon from "@mui/icons-material/Loyalty";
import StarIcon from "@mui/icons-material/Star";
import VerifiedIcon from "@mui/icons-material/Verified";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";

const ICON_COMPONENTS = {
    crown: WorkspacePremiumIcon,
    card_membership: CardMembershipIcon,
    star: StarIcon,
    diamond: DiamondIcon,
    verified: VerifiedIcon,
    loyalty: LoyaltyIcon,
    award: EmojiEventsIcon,
    bolt: BoltIcon,
};

const MembershipPlanIcon = ({ icon = "crown", fontSize = "small", className = "" }) => {
    const IconComponent = ICON_COMPONENTS[icon] || WorkspacePremiumIcon;
    return <IconComponent fontSize={fontSize} className={className} />;
};

export default MembershipPlanIcon;
