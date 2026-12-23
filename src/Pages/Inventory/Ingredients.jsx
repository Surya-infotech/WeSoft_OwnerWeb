import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import LocalPrintshopOutlinedIcon from '@mui/icons-material/LocalPrintshopOutlined';
import GetIngredients from '../../Components/Inventory/Ingredients/GetIngredients';
import BarcodeLabelStudioModal from '../Custom/BarcodeLabelStudioModal';
import { useLanguage } from '../../Context/useLanguage';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Inventory/Ingredients/ingredient.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const Ingredients = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const { selectedBranch, setSelectedBranch } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [selectedIngredientIds, setSelectedIngredientIds] = useState([]);
    const [labelStudioOpen, setLabelStudioOpen] = useState(false);
    const [labelStudioItems, setLabelStudioItems] = useState([]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.rawmaterials) document.title = translations.rawmaterials + " | " + softwareName;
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

    useEffect(() => {
        if (location.state && location.state.selectedBranchId) {
            setSelectedBranch(location.state.selectedBranchId);
            navigate(location.pathname, { replace: true, state: { ...location.state, selectedBranchId: undefined } });
        }
    }, [location.state, navigate, setSelectedBranch]);

    const handleAddNewClick = () => navigate('/Inventory/AddIngredient');

    const handleOpenBulkLabels = () => {
        if (selectedIngredientIds.length === 0) return;
        setLabelStudioItems(selectedIngredientIds.map((id) => ({ id })));
        setLabelStudioOpen(true);
    };

    const handleOpenSingleLabel = (item) => {
        const id = item?._id || item?.ingredientid;
        if (!id) return;
        setLabelStudioItems([{ id }]);
        setLabelStudioOpen(true);
    };

    return (<>
        <div className="Ingredient-container Item-container">
            <div className="ingredient-container item-container">
                <h6 className="ingredient-headingname item-headingname">{translations.rawmaterials}</h6>
                <div className="ingredient-form-container item-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="ingredient-header item-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {selectedIngredientIds.length > 0 && (
                            <button
                                type="button"
                                className="print-labels-btn"
                                onClick={handleOpenBulkLabels}
                            >
                                <LocalPrintshopOutlinedIcon fontSize="small" />
                                <span>
                                    {translations.printlabels} ({selectedIngredientIds.length})
                                </span>
                            </button>
                        )}
                        {hasInventoryAccess && canAdd('inventoryIngredients') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                    </div>
                    <GetIngredients
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        selectedIds={selectedIngredientIds}
                        onSelectionChange={setSelectedIngredientIds}
                        onPrintLabel={handleOpenSingleLabel}
                    />
                </div>
            </div>
        </div>
        <BarcodeLabelStudioModal
            open={labelStudioOpen}
            onClose={() => setLabelStudioOpen(false)}
            sourceType="ingredient"
            sourceItems={labelStudioItems}
            branchId={selectedBranch}
        />
    </>);
};

export default Ingredients;