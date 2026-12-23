import { formatCurrencyFromDetails } from './FormatCurrency';

/**
 * Formats currency amount using currency configuration object
 * @param {number} amount - The amount to format
 * @param {object} currency - Currency configuration object with properties: decimal, thousandseparator, decimalseparator, currencysymbol, currencyposition
 * @returns {string} Formatted currency string
 */
export const formatCurrencyWithConfig = (amount, currency) => {
    if (!amount && amount !== 0) return '-';
    if (!currency) return `${(Number(amount) || 0).toFixed(2)}`;
    const normalized = {
        ...currency,
        currencysymbol: currency.currencysymbol || currency.currencySymbol || '$',
    };
    return formatCurrencyFromDetails(amount, normalized, {});
};

/**
 * Formats duration text (e.g., "1 Month", "3 Months", "1 Year", "3 Years")
 * @param {number} durationvalue - The duration value (e.g., 1, 3, 6)
 * @param {string} duration - The duration type (e.g., "month", "year")
 * @param {object} translations - Translations object with Month, Months, Year, Years keys
 * @returns {string} Formatted duration string
 */
export const formatDuration = (durationvalue, duration, translations = {}) => {
    if (!durationvalue || !duration) return '';

    const durationLower = duration.toLowerCase();
    const isPlural = durationvalue > 1;

    let durationText = '';
    if (durationLower === 'month' || durationLower === 'months') {
        durationText = isPlural ? (translations.Months) : (translations.Month);
    } else if (durationLower === 'year' || durationLower === 'years') {
        durationText = isPlural ? (translations.Years) : (translations.Year);
    } else {
        // Fallback to capitalized duration if translation not found
        durationText = duration.charAt(0).toUpperCase() + duration.slice(1) + (isPlural ? 's' : '');
    }

    return `${durationvalue} ${durationText}`;
};

/**
 * Gets the feature value for a specific feature name from plan limits
 * @param {object} plan - Plan object with planaccess and planlimits
 * @param {string} featureName - Feature name to search for (e.g., 'business', 'branch')
 * @param {object} translations - Translations object with 'unlimited' key
 * @returns {string} Feature limit value or 'Unlimited' or '-'
 */
export const getFeatureValue = (plan, featureName, translations = {}, defaultUnlimited = false) => {
    if (plan.planaccess === 'unlimited') {
        return translations.unlimited;
    }

    const featureNameLower = featureName.toLowerCase();

    if (plan.planlimits && Array.isArray(plan.planlimits) && plan.planlimits.length > 0) {
        const pageLimit = plan.planlimits.find(l => {
            if (!l || !l.page) return false;
            const pageName = l.page.toLowerCase();
            return pageName === featureNameLower || pageName.includes(featureNameLower) || featureNameLower.includes(pageName);
        });

        if (pageLimit && pageLimit.limit) {
            const limitValue = pageLimit.limit.trim();
            if (limitValue.toLowerCase() === 'unlimited' || limitValue === '' || limitValue === '-1') {
                return translations.unlimited;
            }
            return limitValue;
        }
    }

    if (defaultUnlimited) {
        return translations.unlimited;
    }

    return '-';
};

/**
 * Gets the list of features with their values for a plan
 * @param {object} plan - Plan object with planaccess and planlimits
 * @param {object} translations - Translations object with feature names and 'unlimited' key
 * @param {boolean} hideEmpty - Whether to hide features with no limits or limit of 0 (default: true)
 * @returns {Array} Array of feature objects with name and value properties
 */
export const getFeatureList = (plan, translations = {}, hideEmpty = true) => {
    const features = [
        { name: translations.Business, key: 'business' },
        { name: translations.branch, key: 'branch' }
    ];

    const featureList = features.map(feature => ({
        name: feature.name,
        value: getFeatureValue(plan, feature.key, translations)
    }));

    if (hideEmpty) {
        return featureList.filter(feature => {
            // Hide features with no limits or limit value of 0
            const value = feature.value?.toString().trim();
            return value && value !== '-' && value !== '0' && value !== '';
        });
    }

    return featureList;
};

/**
 * Gets master list of module definitions with translated names
 * @param {object} translations - Translations object
 * @returns {Array} Array of module objects with key and name properties
 */
export const getModuleDefs = (translations = {}) => [
    { key: 'inventory', name: translations.inventory },
    { key: 'finance', name: translations.finance },
    { key: 'hrms', name: translations.hrms },
    { key: 'coupon', name: translations.coupon },
    { key: 'membership', name: translations.membership },
    { key: 'rewards', name: translations.rewards },
    { key: 'giftcards', name: translations.giftcards },
    { key: 'cashback', name: translations.cashback },
    { key: 'tablereservation', name: translations.tablereservation },
    { key: 'assetmanagement', name: translations.assetmanagement },
    { key: 'aiassistant', name: translations.aiassistant },
];

/**
 * Gets active modules for a plan where module flag is true
 * @param {object} plan - Plan object with modules object
 * @param {object} translations - Translations object
 * @returns {Array} Array of active module objects with key and name properties
 */
export const getModuleList = (plan, translations = {}) => {
    if (!plan || !plan.modules || typeof plan.modules !== 'object') return [];

    return getModuleDefs(translations).filter(mod => Boolean(plan.modules[mod.key]));
};