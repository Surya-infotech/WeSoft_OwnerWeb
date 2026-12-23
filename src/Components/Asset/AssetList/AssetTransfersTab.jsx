import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import ViewButton from '../../../Pages/Custom/ViewButton';
import TransferDetailModal from '../Transfers/TransferDetailModal';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/Transfers/gettransfer.scss";

const AssetTransfersTab = ({ assetId }) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [transfers, setTransfers] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [viewTransferModalOpen, setViewTransferModalOpen] = useState(false);
    const [selectedTransferForView, setSelectedTransferForView] = useState(null);

    const handleViewClick = (transfer) => {
        setSelectedTransferForView(transfer);
        setViewTransferModalOpen(true);
    };

    useEffect(() => {
        if (!assetId || !CheckToken(token, logoutUser, navigate)) return;

        const fetchTransfers = async () => {
            try {
                setLoading(true);
                const res = await fetch(`${backendUrl}/Owner/Asset/GetAssetTransferDetails/${ownerId}/${assetId}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (res.ok && Array.isArray(data)) {
                    setTransfers(data);
                } else {
                    setTransfers([]);
                }
            } catch (err) {
                console.error("Failed to load asset transfers:", err);
                setTransfers([]);
            } finally {
                setLoading(false);
            }
        };

        fetchTransfers();
    }, [assetId, ownerId, token, backendUrl]);

    useEffect(() => {
        setCurrentPage(1);
    }, [assetId]);

    const totalRecords = transfers.length;
    const totalPages = Math.ceil(totalRecords / pageSize);
    const visibleTransfers = transfers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <div className="asset-tab-inner">
            <div className="tab-action-bar">
                <div className="tab-stats">
                    <span className="stat-pill">
                        {translations.transfers}: <span className="stat-value">{transfers.length}</span>
                    </span>
                </div>
                {hasAssetAccess && canAdd('assetTransfers') && (
                    <button
                        type="button"
                        className="tab-btn"
                        onClick={() => navigate('/Asset/AddTransfer')}
                    >
                        <AddIcon fontSize="small" />
                        {translations.addtransfer}
                    </button>
                )}
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={7} rows={8} />
            ) : (
                    <table className="assettable assettransfertable">
                        <thead>
                            <tr>
                                <th>{translations.frombranch}</th>
                                <th>{translations.tobranch}</th>
                                <th>{translations.transferdate}</th>
                                <th>{translations.receiveddate}</th>
                                <th>{translations.status}</th>
                                <th>{translations.reason}</th>
                                {hasAssetAccess && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {visibleTransfers.length > 0 ? (
                                visibleTransfers.map(tr => (
                                    <tr key={tr.transferid}>
                                        <td>{tr.frombranchname || "—"}</td>
                                        <td>{tr.tobranchname || "—"}</td>
                                        <td>{tr.transferdate || "—"}</td>
                                        <td>{tr.receiveddate || "—"}</td>
                                        <td>
                                            <span className={`badge-condition ${tr.status === 'received' ? 'new' : (tr.status === 'cancelled' ? 'damaged' : 'fair')}`}>
                                                {tr.status}
                                            </span>
                                        </td>
                                        <td>{tr.reason || "—"}</td>
                                        {hasAssetAccess && (
                                            <td>
                                                <div className="action-buttons-cell">
                                                    <ViewButton onClick={() => handleViewClick(tr)} />
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={hasAssetAccess ? "7" : "6"}>
                                        {translations.norecordfound}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
            {viewTransferModalOpen && (
                <TransferDetailModal
                    open={viewTransferModalOpen}
                    onClose={() => {
                        setViewTransferModalOpen(false);
                        setSelectedTransferForView(null);
                    }}
                    transfer={selectedTransferForView}
                />
            )}
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </div>
    );
};

export default AssetTransfersTab;
