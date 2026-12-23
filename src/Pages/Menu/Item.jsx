import ImportExportButton from '../Custom/ImportExportButton';
import LocalPrintshopOutlinedIcon from '@mui/icons-material/LocalPrintshopOutlined';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetItem from '../../Components/Menu/Item/GetItem';
import BarcodeLabelStudioModal from '../Custom/BarcodeLabelStudioModal';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/Menu/Item/item.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const Item = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [selectedItemIds, setSelectedItemIds] = useState([]);
    const [labelStudioOpen, setLabelStudioOpen] = useState(false);
    const [labelStudioItems, setLabelStudioItems] = useState([]);
    const { canAdd, canExport, canImport } = usePermissions();

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Item) document.title = translations.Item + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    const handleImportSuccess = (result) => {
        setRefreshKey(prev => prev + 1);
        if (result && result.importedCount > 0) {
            setAlertMessage(`${translations.importSuccess}: ${result.importedCount} ${translations.itemsFound}`);
        }
    };

    const handleAddNewClick = () => navigate(`/Menu/AddItem`);

    const handleOpenBulkLabels = () => {
        if (selectedItemIds.length === 0) return;
        setLabelStudioItems(selectedItemIds.map((id) => ({ id })));
        setLabelStudioOpen(true);
    };

    const handleOpenSingleLabel = (item) => {
        const id = item?._id || item?.itemid;
        if (!id) return;
        setLabelStudioItems([{ id }]);
        setLabelStudioOpen(true);
    };

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetItem/${ownerId}?all=true`, {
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
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const items = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            const activeLabel = translations.active;
            const inactiveLabel = translations.inactive;

            exportTableData({
                format,
                title: translations.Item,
                headers: [
                    translations.itemname,
                    translations.sku,
                    translations.primarybarcode,
                    translations.description,
                    translations.itemtype,
                    translations.preparationtime,
                    translations.menuname,
                    translations.itemcategoryname,
                    translations.Branches,
                    translations.status,
                ],
                rows: items.map((i) => {
                    const rawType = i.itemtype ?? i.itemType ?? "";
                    const cleanType = String(rawType).trim().toLowerCase();
                    const formattedType =
                        cleanType === "veg" || cleanType === "vegetarian"
                            ? translations.veg
                            : cleanType === "non-veg" || cleanType === "nonveg" || cleanType === "nonvegetarian"
                                ? translations.nonveg
                                : (rawType || "-");

                    const prepTime = i.preparationtime ?? i.preparationTime;
                    const formattedPrepTime =
                        prepTime !== undefined && prepTime !== null && prepTime !== ""
                            ? `${prepTime} ${translations.mins}`
                            : "-";

                    const desc = typeof i.description === "string"
                        ? i.description.replace(/<[^>]*>/g, "").trim() || "-"
                        : (i.description || i.itemdescription || "-");

                    return [
                        i.itemname || "",
                        i.sku || "-",
                        i.barcode || "-",
                        desc,
                        formattedType,
                        formattedPrepTime,
                        i.menuname || "",
                        i.itemcategoryname || "",
                        String(i.branchcount ?? 0),
                        i.status ? activeLabel : inactiveLabel,
                    ];
                }),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="Item-container">
            <div className="item-container">
                <h6 className="item-headingname">{translations.Item}</h6>
                <div className="item-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="item-header">
                        <SearchInput
                            placeholder={translations.searchitemsplaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {selectedItemIds.length > 0 && (
                            <button
                                type="button"
                                className="print-labels-btn"
                                onClick={handleOpenBulkLabels}
                            >
                                <LocalPrintshopOutlinedIcon fontSize="small" />
                                <span>
                                    {translations.printlabels} ({selectedItemIds.length})
                                </span>
                            </button>
                        )}
                        {canAdd('item') && <button type="button" className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                        <ImportExportButton
                            canImport={canImport('item')}
                            canExport={canExport('item')}
                            onImportSuccess={handleImportSuccess}
                            onExport={handleExport}
                            exportLoading={exportLoading}
                        />
                    </div>
                    <GetItem
                        searchValue={searchValue}
                        refreshKey={refreshKey}
                        selectedIds={selectedItemIds}
                        onSelectionChange={setSelectedItemIds}
                        onPrintLabel={handleOpenSingleLabel}
                    />
                </div>
            </div>
        </div>
        <BarcodeLabelStudioModal
            open={labelStudioOpen}
            onClose={() => setLabelStudioOpen(false)}
            sourceType="menu"
            sourceItems={labelStudioItems}
        />
    </>);
};

export default Item;