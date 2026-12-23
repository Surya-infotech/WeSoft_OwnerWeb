import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import GetCustomer from '../../Components/Main/Customer/GetCustomer';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import "../../Scss/Main/Customer/customer.scss";
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const Customer = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const [searchValue, setSearchValue] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const { canExport } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Customer) document.title = translations.Customer + " | " + softwareName;
    }, [translations, softwareName]);

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetCustomers/${ownerId}?all=true`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Failed to connect to customer database.": translations.servererror,
                    "Server error": translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const customers = Array.isArray(data) ? data : [];

            exportTableData({
                format,
                title: translations.Customer,
                headers: [
                    translations.customername,
                    translations.email,
                    translations.phone,
                ],
                rows: customers.map((c) => [
                    `${c.customerfirstname || ""} ${c.customerlastname || ""}`.trim(),
                    c.email || "",
                    c.phone || "",
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="Customer-container">
            <div className="customer-container">
                <h6 className="customer-headingname">{translations.Customer}</h6>
                <div className="customer-form-container">
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="customer-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canExport('customer') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <GetCustomer searchValue={searchValue} />
                </div>
            </div>
        </div>
    );
};

export default Customer;