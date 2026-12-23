import Dropdown from "../Dropdown/Dropdown";
import { useLanguage } from '../../Context/useLanguage';

const DateFormat = ({ selectedDateFormat, onFormatChange }) => {
    const { translations } = useLanguage();
    const dateFormats = ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY/MM/DD", "MMMM DD, YYYY"];
    const options = dateFormats.map(format => ({ format }));

    return (
        <Dropdown
            selectedValue={selectedDateFormat}
            onValueChange={onFormatChange}
            label={translations.dateformat}
            options={options}
            labelKey="format"
            valueKey="format"
            placeholder={translations.dateformat}
        />
    );
};

export default DateFormat;