import CryptoJS from 'crypto-js';

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_SECRET_KEY || '';

/**
 * Encrypts a string before saving to localStorage.
 * @param {string} text
 * @returns {string}
 */
export const encryptValue = (text) => {
    if (!text || typeof text !== 'string' || !ENCRYPTION_KEY) return text || '';
    try {
        return CryptoJS.AES.encrypt(text.trim(), ENCRYPTION_KEY).toString();
    } catch {
        return text;
    }
};

/**
 * Decrypts an encrypted string retrieved from localStorage.
 * Handles both encrypted strings and legacy plain-text strings seamlessly.
 * @param {string} cipherText
 * @returns {string}
 */
export const decryptValue = (cipherText) => {
    if (!cipherText || typeof cipherText !== 'string' || !ENCRYPTION_KEY) return cipherText || '';
    try {
        // If not matching typical AES ciphertext format, return as-is (legacy unencrypted)
        if (!cipherText.startsWith('U2FsdGVkX1')) {
            return cipherText;
        }

        const bytes = CryptoJS.AES.decrypt(cipherText, ENCRYPTION_KEY);
        const decrypted = bytes.toString(CryptoJS.enc.Utf8);
        if (decrypted && decrypted.trim().length > 0) {
            return decrypted.trim();
        }
        return '';
    } catch {
        return '';
    }
};