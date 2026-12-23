import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import PlaceholderEmployeeImage from '../../../asset/profileplaceholder.png';
import { useLanguage } from '../../../Context/useLanguage';
import getTranslatedEmployeeRole from '../../../utils/getTranslatedEmployeeRole';

const OverviewTab = ({ employeeData }) => {
    const { translations } = useLanguage();

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return dateString;
            return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        } catch {
            return dateString;
        }
    };

    if (!employeeData) {
        return (
            <div className="no-data-message">
                <p>{translations.nodatafound}</p>
            </div>
        );
    }

    const fullName = `${employeeData.employeefirstname || ''} ${employeeData.employeelastname || ''}`.trim() || '-';
    const translatedRole = getTranslatedEmployeeRole(employeeData.role, translations);
    const subtitle = employeeData.businessname
        ? `${employeeData.businessname}${employeeData.branchname ? ` - ${employeeData.branchname}` : ''}`
        : (employeeData.branchname || '');

    return (
        <div className="employeeoverview-card">
            <div className="employee-header-section">
                <div className="employee-image-container">
                    <img
                        src={employeeData.profileurl || PlaceholderEmployeeImage}
                        alt={fullName}
                        className="employee-overview-image"
                        loading="lazy"
                        decoding="async"
                    />
                </div>
                <div className="employee-title-section">
                    <h4 className="employee-name-title">{fullName}</h4>
                    {subtitle && (
                        <p className="employee-business-title">{subtitle}</p>
                    )}
                    <div className="employee-contact-info">
                        {employeeData.phone && (
                            <p className="employee-mobile">
                                <PhoneIcon className="contact-icon" />
                                {employeeData.phone}
                            </p>
                        )}
                        {employeeData.email && (
                            <p className="employee-mobile">
                                <EmailIcon className="contact-icon" />
                                {employeeData.email}
                            </p>
                        )}
                    </div>
                </div>
                <span className={`status-badge ${employeeData.status ? 'active' : 'inactive'}`}>
                    {employeeData.status ? translations.active : translations.inactive}
                </span>
            </div>

            <div className="employee-details-section">
                <div className="details-grid">
                    <div className="detail-item">
                        <span className="detail-label">{translations.employeeid}</span>
                        <span className="detail-value">{employeeData.empid || employeeData.employeeid || '-'}</span>
                    </div>
                    <div className="detail-item">
                        <span className="detail-label">{translations.role}</span>
                        <span className="detail-value">{translatedRole || '-'}</span>
                    </div>
                    <div className="detail-item">
                        <span className="detail-label">{translations.startdate}</span>
                        <span className="detail-value">{formatDate(employeeData.joiningdate)}</span>
                    </div>
                    <div className="detail-item">
                        <span className="detail-label">{translations.availabilitystatus}</span>
                        <span className="detail-value">{employeeData.availabilitystatus || '-'}</span>
                    </div>
                    <div className="detail-item">
                        <span className="detail-label">{translations.createdat}</span>
                        <span className="detail-value">{formatDate(employeeData.createdAt)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OverviewTab;