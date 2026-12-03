import ErrorIcon from '@mui/icons-material/Error';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Pages/Custom/deletemodal.scss";

const WarningModal = ({ open, message, onClose }) => {
    const { translations } = useLanguage();

    if (open === false) return null;

    return (<>
        <div className="modal fade show warning-modal" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
                <div className="modal-content">
                    <div className="modal-header">
                        <ErrorIcon className="warning-icon" />
                        <h5 className="modal-title">{translations.warning}</h5>
                    </div>
                    <div className="modal-body text-center">
                        <p>{message || translations.somethingwentwrong}</p>
                    </div>
                    <div className="modal-footer justify-content-center">
                        <button type="button" className="btn btn-primary" onClick={onClose}>
                            {translations.okgotit}
                        </button>
                    </div>
                </div>
            </div>
        </div>
        <div className="modal-backdrop fade show warning-modal-backdrop"></div>
    </>);
};

export default WarningModal;