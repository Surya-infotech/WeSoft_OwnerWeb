import { Country } from 'country-state-city';

/**
 * Centralized list of allowed Country ISO 2-letter codes.
 * Add or remove country ISO codes here to control allowed countries across the application.
 * Example: ['IN', 'US', 'CA', 'GB', 'AE', 'AU', 'DE', 'FR', 'ES', 'SG']
 * Leave as an empty array [] to allow all countries.
 */
const ALLOWED_COUNTRY_CODES = [
    'IN', // India
    'US', // United States
    'CA', // Canada
    'GB', // United Kingdom
    'AE', // United Arab Emirates
    'AU', // Australia
    'DE', // Germany
    'FR', // France
    'ES', // Spain
    'SG', // Singapore
];

/**
 * Returns the filtered array of allowed countries formatted as [{ isoCode, name }, ...]
 */
export const getAllowedCountries = () => {
    const allCountries = Country.getAllCountries();
    if (!ALLOWED_COUNTRY_CODES || ALLOWED_COUNTRY_CODES.length === 0) {
        return allCountries.map(country => ({
            isoCode: country.isoCode,
            name: country.name
        }));
    }
    const allowedSet = new Set(ALLOWED_COUNTRY_CODES.map(code => code.toUpperCase()));
    return allCountries
        .filter(country => allowedSet.has(country.isoCode.toUpperCase()))
        .map(country => ({
            isoCode: country.isoCode,
            name: country.name
        }));
};

/**
 * Finds a country by name or ISO code from all available countries.
 * Useful when populating existing saved branch country details even if restricted.
 */
export const findCountryByNameOrCode = (identifier) => {
    if (!identifier) return null;
    const target = String(identifier).trim().toLowerCase();
    const allCountries = Country.getAllCountries();
    return allCountries.find(
        c => c.name.toLowerCase() === target || c.isoCode.toLowerCase() === target
    ) || null;
};