/**
 * Event-based toast trigger for non-React utility functions (e.g. exportTableData, printer utils).
 * @param {string} message
 * @param {Object} [options]
 * @param {'success' | 'info' | 'warning' | 'error'} [options.severity='success']
 * @param {number} [options.autoHideDuration=3500]
 */
export const notify = (message, options = {}) => {
    if (typeof window !== 'undefined' && message) {
        window.dispatchEvent(
            new CustomEvent('savoryops:toast', {
                detail: { message, ...options }
            })
        );
    }
};

export default notify;