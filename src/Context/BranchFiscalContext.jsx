import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../Middleware/Auth';

const BranchFiscalContext =
    globalThis.__SAVORYOPS_BRANCH_FISCAL_CONTEXT__ ||
    (globalThis.__SAVORYOPS_BRANCH_FISCAL_CONTEXT__ = createContext(null));

export const BranchFiscalProvider = ({ children }) => {
    const { ownerId, token } = useAuth();
    const [branches, setBranches] = useState([]);
    const [businesses, setBusinesses] = useState([]);
    const [fiscalYears, setFiscalYears] = useState([]);
    const [selectedBranch, setSelectedBranchState] = useState(() => { try { return sessionStorage.getItem('selectedBranch') || ''; } catch { return ''; } });
    const [selectedBusiness, setSelectedBusinessState] = useState(() => { try { return sessionStorage.getItem('selectedBusiness') || ''; } catch { return ''; } });
    const [selectedFiscalYear, setSelectedFiscalYearState] = useState(() => { try { return sessionStorage.getItem('selectedFiscalYear') || ''; } catch { return ''; } });
    const [loading, setLoading] = useState(false);

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const setSelectedBranch = (branchId) => {
        setSelectedBranchState(branchId);
        if (branchId) {
            sessionStorage.setItem('selectedBranch', branchId);
        } else {
            sessionStorage.removeItem('selectedBranch');
        }
    };

    const setSelectedBusiness = (businessId) => {
        setSelectedBusinessState(businessId);
        if (businessId !== undefined && businessId !== null && businessId !== '') {
            sessionStorage.setItem('selectedBusiness', String(businessId));
        } else {
            sessionStorage.removeItem('selectedBusiness');
        }
    };

    const setSelectedFiscalYear = (fiscalYearId) => {
        setSelectedFiscalYearState(fiscalYearId);
        if (fiscalYearId) {
            sessionStorage.setItem('selectedFiscalYear', fiscalYearId);
        } else {
            sessionStorage.removeItem('selectedFiscalYear');
        }
    };

    const fetchData = useCallback(async () => {
        const publicMatch = typeof window !== 'undefined'
            ? window.location.pathname.match(/\/Public\/(?:POS|KOT)\/([^/]+)/i)
            : null;
        const effectiveOwnerId = publicMatch ? publicMatch[1] : ownerId;
        const isPublicPage = !!publicMatch;

        if (!effectiveOwnerId || (!isPublicPage && !token)) {
            setBranches([]);
            setBusinesses([]);
            setFiscalYears([]);
            setSelectedBranchState('');
            setSelectedBusinessState('');
            setSelectedFiscalYearState('');
            return;
        }

        setLoading(true);
        try {
            const branchUrl = isPublicPage
                ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetBranches/${effectiveOwnerId}`
                : `${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${effectiveOwnerId}`;
            const businessUrl = !isPublicPage
                ? `${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${effectiveOwnerId}`
                : null;
            const fiscalUrl = isPublicPage
                ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetFiscalYear/${effectiveOwnerId}`
                : `${adminPanelBackendPath}/Owner/Home/GetAllFiscalYear/${effectiveOwnerId}`;

            const headers = isPublicPage
                ? { "Content-Type": "application/json" }
                : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

            // Fetch branches
            const branchResponse = await fetch(branchUrl, {
                method: "GET",
                headers,
            });

            let fetchedBranches = [];
            if (branchResponse.ok) {
                const branchData = await branchResponse.json();
                fetchedBranches = branchData.map(branch => ({
                    ...branch,
                    displayLabel: `${branch.branchname} (${branch.businessname})`,
                    combinedName: `${branch.branchname} (${branch.businessname})`
                }));
                setBranches(fetchedBranches);

                // Initialize or validate selectedBranch
                const savedBranch = sessionStorage.getItem('selectedBranch');
                const branchExists = fetchedBranches.some(b => b.branchid === savedBranch);
                if (branchExists) {
                    setSelectedBranchState(savedBranch);
                } else if (fetchedBranches.length > 0) {
                    setSelectedBranchState(fetchedBranches[0].branchid);
                    sessionStorage.setItem('selectedBranch', fetchedBranches[0].branchid);
                } else {
                    setSelectedBranchState('');
                }
            }

            // Fetch businesses (for authenticated owner/manager pages)
            if (businessUrl) {
                const bizResponse = await fetch(businessUrl, {
                    method: "GET",
                    headers,
                });
                if (bizResponse.ok) {
                    const bizRaw = await bizResponse.json();
                    const fetchedBusinesses = Array.isArray(bizRaw) ? bizRaw : (bizRaw?.businesses || []);
                    setBusinesses(fetchedBusinesses);

                    const savedBiz = (() => { try { return sessionStorage.getItem('selectedBusiness'); } catch { return ''; } })();
                    const matchedBiz = savedBiz
                        ? fetchedBusinesses.find(b => String(b.businessid) === String(savedBiz))
                        : null;
                    if (matchedBiz) {
                        setSelectedBusinessState(matchedBiz.businessid);
                    } else if (fetchedBusinesses.length > 0) {
                        setSelectedBusinessState(fetchedBusinesses[0].businessid);
                        try { sessionStorage.setItem('selectedBusiness', String(fetchedBusinesses[0].businessid)); } catch { /* ignore */ }
                    } else {
                        setSelectedBusinessState('');
                    }
                }
            }

            // Fetch fiscal years
            const fiscalResponse = await fetch(fiscalUrl, {
                method: "GET",
                headers,
            });

            if (fiscalResponse.ok) {
                const fiscalData = await fiscalResponse.json();
                setFiscalYears(fiscalData);

                // Initialize or validate selectedFiscalYear
                const savedFiscal = sessionStorage.getItem('selectedFiscalYear');
                const fiscalExists = fiscalData.some(f => f.fiscalyearid === savedFiscal);
                if (fiscalExists) {
                    setSelectedFiscalYearState(savedFiscal);
                } else if (fiscalData.length > 0) {
                    setSelectedFiscalYearState(fiscalData[0].fiscalyearid);
                    sessionStorage.setItem('selectedFiscalYear', fiscalData[0].fiscalyearid);
                } else {
                    setSelectedFiscalYearState('');
                }
            }
        } catch (error) {
            console.error("Error fetching branch or fiscal year data in context:", error);
        } finally {
            setLoading(false);
        }
    }, [ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const selectedBranchData = useMemo(() => {
        if (!branches || branches.length === 0) return null;
        if (selectedBranch && selectedBranch !== "all") {
            return branches.find(b => String(b.branchid) === String(selectedBranch)) || branches[0];
        }
        return branches[0];
    }, [branches, selectedBranch]);

    const selectedBusinessData = useMemo(() => {
        if (!businesses || businesses.length === 0) return null;
        if (selectedBusiness !== undefined && selectedBusiness !== null && selectedBusiness !== '' && selectedBusiness !== 'all') {
            return businesses.find(b => String(b.businessid) === String(selectedBusiness)) || businesses[0];
        }
        return businesses[0];
    }, [businesses, selectedBusiness]);

    const currencyDetails = useMemo(() => {
        if (!selectedBranchData) return null;
        return {
            currency: selectedBranchData.currency || "",
            currencysymbol: selectedBranchData.currencysymbol || "",
            currencyposition: selectedBranchData.currencyposition || "before",
            decimal: selectedBranchData.decimal !== undefined ? Number(selectedBranchData.decimal) : 2,
            thousandseparator: selectedBranchData.thousandseparator || ",",
            decimalseparator: selectedBranchData.decimalseparator || ".",
        };
    }, [selectedBranchData]);

    return (
        <BranchFiscalContext.Provider
            value={{
                branches,
                businesses,
                fiscalYears,
                selectedBranch,
                selectedBusiness,
                selectedFiscalYear,
                selectedBranchData,
                selectedBusinessData,
                currencyDetails,
                setSelectedBranch,
                setSelectedBusiness,
                setSelectedFiscalYear,
                loading,
                refreshData: fetchData
            }}
        >
            {children}
        </BranchFiscalContext.Provider>
    );
};

export const useBranchFiscal = () => {
    const context = useContext(BranchFiscalContext);
    if (!context) {
        throw new Error('useBranchFiscal must be used within a BranchFiscalProvider');
    }
    return context;
};