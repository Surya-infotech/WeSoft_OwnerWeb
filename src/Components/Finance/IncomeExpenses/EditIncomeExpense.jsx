import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import moment from 'moment';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Finance/IncomeExpenses/addincomeexpense.scss";

const EditIncomeExpense = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { branches } = useBranchFiscal();
    const { canEdit, loading: permsLoading } = usePermissions();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [categories, setCategories] = useState([]);

    const [formData, setFormData] = useState({
        type: "expense",
        branchid: "",
        categoryid: "",
        amount: "",
        paymentmethod: "Cash",
        transactiondate: moment().format('YYYY-MM-DD'),
        paidtoorreceivedfrom: "",
        referenceno: "",
        notes: ""
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editincomeexpense) document.title = translations.editincomeexpense + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (!permsLoading && !canEdit('financeIncomeExpenses')) {
            navigate('/Finance/IncomeExpenses');
        }
    }, [canEdit, permsLoading, navigate]);

    // Fetch categories when type changes
    useEffect(() => {
        const fetchCategories = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const res = await fetch(`${backendUrl}/Owner/Finance/GetFinanceCategories_statustrue/${ownerId}?type=${formData.type}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (res.ok) {
                    setCategories(Array.isArray(data) ? data : []);
                }
            } catch {
                setCategories([]);
            }
        };
        if (formData.type) {
            fetchCategories();
        }
    }, [backendUrl, ownerId, token, formData.type, logoutUser, navigate]);

    // Filter categories based on selected transaction type (expense / income)
    const filteredCategories = useMemo(() => {
        return categories.filter(
            cat => cat.type?.toLowerCase() === formData.type?.toLowerCase()
        );
    }, [categories, formData.type]);

    // Fetch existing transaction
    useEffect(() => {
        const fetchTransaction = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setIsLoading(true);
                const res = await fetch(`${backendUrl}/Owner/Finance/GetTransaction/${ownerId}/${id}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (res.ok && data) {
                    setFormData({
                        type: data.type || "expense",
                        branchid: data.branchid !== undefined ? Number(data.branchid) : "",
                        categoryid: data.categoryid !== undefined ? Number(data.categoryid) : "",
                        amount: data.amount || "",
                        paymentmethod: data.paymentmethod || "Cash",
                        transactiondate: data.transactiondate || moment().format('YYYY-MM-DD'),
                        paidtoorreceivedfrom: data.paidtoorreceivedfrom || "",
                        referenceno: data.referenceno || "",
                        notes: data.notes || ""
                    });
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Transaction not found": translations.transactionnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTransaction();
    }, [id, backendUrl, ownerId, token, logoutUser, navigate, translations.servererror]);

    const paymentMethodOptions = [
        { value: "Cash", label: translations.cash },
        { value: "UPI", label: translations.upi },
        { value: "Card", label: translations.card },
        { value: "Bank Transfer", label: translations.banktransfer },
        { value: "Cheque", label: translations.cheque }
    ];

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.branchid || !formData.categoryid || !formData.amount || Number(formData.amount) <= 0 || !formData.transactiondate || !formData.paymentmethod) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        const selectedBranchObj = branches.find(b => String(b.branchid) === String(formData.branchid));
        const selectedCatObj = categories.find(c => String(c.categoryid) === String(formData.categoryid));

        const payload = {
            branchid: Number(formData.branchid),
            branchname: selectedBranchObj?.branchname || "",
            currency: selectedBranchObj?.currency || "",
            currencysymbol: selectedBranchObj?.currencysymbol || "",
            currencyposition: selectedBranchObj?.currencyposition || "before",
            decimal: selectedBranchObj?.decimal !== undefined ? Number(selectedBranchObj.decimal) : 2,
            thousandseparator: selectedBranchObj?.thousandseparator || ",",
            decimalseparator: selectedBranchObj?.decimalseparator || ".",
            categoryid: Number(formData.categoryid),
            categoryname: selectedCatObj?.categoryname || "",
            type: formData.type,
            amount: Number(formData.amount),
            paymentmethod: formData.paymentmethod,
            transactiondate: formData.transactiondate,
            paidtoorreceivedfrom: formData.paidtoorreceivedfrom,
            referenceno: formData.referenceno,
            notes: formData.notes
        };

        try {
            const response = await fetch(`${backendUrl}/Owner/Finance/UpdateTransaction/${ownerId}/${id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify(payload)
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Finance/IncomeExpenses', {
                    state: {
                        message: translations.updateincomeexpensesuccessfull
                    }
                });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Transaction not found": translations.transactionnotfound,
                    "Fiscal Year is Not found": translations.fiscalyearisnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[resData.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/Finance/IncomeExpenses');

    const selectedBranchObj = branches.find(b => String(b.branchid) === String(formData.branchid));
    const currencyDetail = selectedBranchObj?.currency && selectedBranchObj?.currencysymbol
        ? `(${selectedBranchObj.currency} - ${selectedBranchObj.currencysymbol})`
        : (selectedBranchObj?.currencysymbol
            ? `(${selectedBranchObj.currencysymbol})`
            : (selectedBranchObj?.currency ? `(${selectedBranchObj.currency})` : ""));

    const isExpense = formData.type === "expense";

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddIncomeExpense-container">
                <div className="Addincomeexpense-container">
                    <h6 className="Addincomeexpense-headingname">{translations.editincomeexpense}</h6>
                    <div className="Addincomeexpense-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                {/* Type Selector */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.transactiontype} <span className="text-danger">*</span></label>
                                        <div className="radio-group">
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="transactiontype"
                                                    value="expense"
                                                    checked={formData.type === "expense"}
                                                    onChange={() => setFormData(prev => ({ ...prev, type: "expense", categoryid: "" }))}
                                                />
                                                {translations.expense}
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="transactiontype"
                                                    value="income"
                                                    checked={formData.type === "income"}
                                                    onChange={() => setFormData(prev => ({ ...prev, type: "income", categoryid: "" }))}
                                                />
                                                {translations.income}
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.branch} <span className="text-danger">*</span></>}
                                            options={branches}
                                            selectedValue={formData.branchid}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, branchid: val }))}
                                            labelKey="branchname"
                                            valueKey="branchid"
                                            placeholder={translations.branchselect}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.category} <span className="text-danger">*</span></>}
                                            options={filteredCategories}
                                            selectedValue={formData.categoryid}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, categoryid: val }))}
                                            labelKey="categoryname"
                                            valueKey="categoryid"
                                            placeholder={translations.selectcategory}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="amount">
                                            {translations.transactionamount} {currencyDetail ? `${currencyDetail} ` : ""}<span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            id="amount"
                                            step="0.01"
                                            min="0.01"
                                            className="form-control"
                                            placeholder={translations.amountplaceholder}
                                            value={formData.amount}
                                            onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.paymentmethod} <span className="text-danger">*</span></>}
                                            options={paymentMethodOptions}
                                            selectedValue={formData.paymentmethod}
                                            onValueChange={(val) => setFormData(prev => ({ ...prev, paymentmethod: val }))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.selectpaymentmethod}
                                            showSearch={false}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="transactiondate">{translations.date} <span className="text-danger">*</span></label>
                                        <DatePicker
                                            id="transactiondate"
                                            name="transactiondate"
                                            selected={formData.transactiondate ? moment(formData.transactiondate, 'YYYY-MM-DD').toDate() : null}
                                            onChange={(date) => setFormData(prev => ({ ...prev, transactiondate: date ? moment(date).format('YYYY-MM-DD') : '' }))}
                                            dateFormat="dd/MM/yyyy"
                                            placeholderText={translations.selectdate}
                                            autoComplete="off"
                                            onKeyDown={(e) => e.preventDefault()}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="paidtoorreceivedfrom">
                                            {isExpense ? translations.paidto : translations.receivedfrom}
                                        </label>
                                        <input
                                            type="text"
                                            id="paidtoorreceivedfrom"
                                            className="form-control"
                                            placeholder={isExpense ? translations.paidtoplaceholder : translations.receivedfromplaceholder}
                                            value={formData.paidtoorreceivedfrom}
                                            onChange={(e) => setFormData(prev => ({ ...prev, paidtoorreceivedfrom: e.target.value }))}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="referenceno">{translations.referenceno}</label>
                                        <input
                                            type="text"
                                            id="referenceno"
                                            className="form-control"
                                            placeholder={translations.referencenoplaceholder}
                                            value={formData.referenceno}
                                            onChange={(e) => setFormData(prev => ({ ...prev, referenceno: e.target.value }))}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label htmlFor="notes">{translations.notes}</label>
                                        <textarea
                                            id="notes"
                                            className="form-control"
                                            rows={3}
                                            placeholder={translations.notesplaceholder}
                                            value={formData.notes}
                                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                                        />
                                    </div>
                                </div>

                                <div className="button-group">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>
                                        {translations.save}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default EditIncomeExpense;