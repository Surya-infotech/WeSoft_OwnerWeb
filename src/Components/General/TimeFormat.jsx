import Dropdown from "../Dropdown/Dropdown";
import { useLanguage } from '../../Context/useLanguage';

const TimeFormat = ({ selectedTimeFormat, onFormatChange }) => {
    const { translations } = useLanguage();
    const timeFormats = ["hh:mm:ss A", "HH:mm:ss", "hh:mm A", "HH:mm"];
    const options = timeFormats.map(format => ({ format }));

    return (
        <Dropdown
            selectedValue={selectedTimeFormat}
            onValueChange={onFormatChange}
            label={translations.timeformat}
            options={options}
            labelKey="format"
            valueKey="format"
            placeholder={translations.timeformat}
        />
    );
};

export default TimeFormat;