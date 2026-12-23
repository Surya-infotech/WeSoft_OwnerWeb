import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import Tooltip from '@mui/material/Tooltip';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import "../../../Scss/Asset/AssetList/getasset.scss";

const GetAssets = ({ searchValue, selectedBranch: propSelectedBranch }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();

    const statusTranslations = {
        in_use: translations.inuse,
        in_storage: translations.instorage,
        under_maintenance: translations.undermaintenance,
        under_repair: translations.underrepair,
        in_transit: translations.intransit,
        damaged: translations.damaged,
        disposed: translations.disposed
    };
    const { hasAssetAccess } = useSubscriptionModules();
    const { selectedBranch: contextBranch, branches } = useBranchFiscal();
    const selectedBranch = propSelectedBranch !== undefined ? propSelectedBranch : contextBranch;
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const formatAssetCost = (cost, asset) => {
        const br = (branches || []).find(b => String(b.branchid) === String(asset?.originalbranchid || asset?.branchid));
        const details = {
            ...br,
            ...asset,
            currencysymbol: asset?.originalcurrencysymbol || asset?.currencysymbol || br?.currencysymbol || "",
            currencyposition: asset?.originalcurrencyposition || asset?.currencyposition || br?.currencyposition || "before",
            decimal: asset?.originaldecimal !== undefined ? asset.originaldecimal : (asset?.decimal !== undefined ? asset.decimal : (br?.decimal !== undefined ? br.decimal : 2)),
            thousandseparator: asset?.originalthousandseparator || asset?.thousandseparator || br?.thousandseparator || ",",
            decimalseparator: asset?.originaldecimalseparator || asset?.decimalseparator || br?.decimalseparator || "."
        };
        return formatCurrencyFromDetails(cost, details);
    };

    const [loading, setLoading] = useState(true);
    const [assets, setAssets] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortAssets = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const fetchAssets = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch) {
            setAssets([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) {
                params.append("search", debouncedSearch.trim());
            }
            if (sortColumn) {
                params.append("sortBy", sortColumn);
                params.append("order", sortDirection);
            }

            const url = `${adminPanelBackendPath}/Owner/Asset/GetAssets/${ownerId}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setAssets(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setAssets(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else if (Array.isArray(data.assets)) {
                    setAssets(data.assets);
                    setTotalRecords(data.assets.length);
                    setTotalPages(Math.ceil(data.assets.length / pageSize) || 1);
                } else {
                    setAssets([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAssets();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, debouncedSearch]);

    const visibleAssets = assets;

    const handleDeleteClick = (asset) => {
        setIsModalOpen(true);
        setSelectedAsset(asset);
    };

    const deleteAsset = async (assetId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/DeleteAsset/${ownerId}/${assetId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setAssets(prev => prev.filter(a => a._id !== assetId));
                setSuccessMessage(translations.assetdeleted);
                fetchAssets();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Asset not found": translations.assetnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
            setIsModalOpen(false);
        }
    };

    const showActionColumn = hasAssetAccess && (canEdit('asset') || canDelete('asset'));

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="assettable">
                        <thead>
                            <tr>
                                <th onClick={() => sortAssets("assetname")}>
                                    {translations.asset} {renderSortIcon("assetname")}
                                </th>
                                <th onClick={() => sortAssets("assetcode")}>
                                    {translations.assetcode} {renderSortIcon("assetcode")}
                                </th>
                                <th onClick={() => sortAssets("serialnumber")}>
                                    {translations.serialnumber} {renderSortIcon("serialnumber")}
                                </th>
                                <th onClick={() => sortAssets("category")}>
                                    {translations.category} {renderSortIcon("category")}
                                </th>
                                <th onClick={() => sortAssets("location")}>
                                    {translations.location} {renderSortIcon("location")}
                                </th>
                                <th onClick={() => sortAssets("purchasecost")}>
                                    {translations.purchasecost} {renderSortIcon("purchasecost")}
                                </th>
                                <th onClick={() => sortAssets("status")}>
                                    {translations.status} {renderSortIcon("status")}
                                </th>
                                {showActionColumn && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {visibleAssets.length > 0 ? (
                                visibleAssets.map(asset => (
                                    <tr key={asset._id}>
                                        <td
                                            className="tdclick font-semibold"
                                            onClick={() => navigate(`/Asset/AssetOverview/${asset._id}`)}
                                        >
                                            <Tooltip title={translations.viewdetails} arrow>
                                                <span>{asset.assetname}</span>
                                            </Tooltip>
                                        </td>
                                        <td>{asset.assetcode || "—"}</td>
                                        <td>{asset.serialnumber || "—"}</td>
                                        <td>{asset.category || "—"}</td>
                                        <td>{asset.location || "—"}</td>
                                        <td className="font-semibold">
                                            {formatAssetCost(asset.purchasecost, asset)}
                                        </td>
                                        <td>
                                            <span className={`badge-status ${asset.status || 'in_use'}`}>
                                                {statusTranslations[asset.status] || asset.status || "—"}
                                            </span>
                                        </td>
                                        {showActionColumn && (
                                            <td>
                                                <div className="action-buttons-cell">
                                                    {canEdit('asset') && (
                                                        <EditButton onClick={() => navigate(`/Asset/EditAsset/${asset._id}`)} />
                                                    )}
                                                    {canDelete('asset') && (
                                                        <DeleteButton onClick={() => handleDeleteClick(asset)} />
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={showActionColumn ? "8" : "7"}>
                                        {translations.norecordfound}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => setPageSize(size)}
                totalRecords={totalRecords}
            />
            {isModalOpen && (
                <DeleteModal
                    open={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    onDelete={() => deleteAsset(selectedAsset?._id)}
                    name={`${selectedAsset?.assetname}`}
                    message={translations.asset}
                    headingname={translations.deleteasset}
                    isLoading={isDeleting}
                />
            )}
        </>
    );
};

export default GetAssets;