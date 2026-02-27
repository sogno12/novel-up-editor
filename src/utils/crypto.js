import CryptoJS from 'crypto-js';

/**
 * PIN 번호를 해시화 (SHA-256)
 * @param {string} pin - 4자리 PIN
 * @returns {string} - 해시된 문자열
 */
export function hashPin(pin) {
    if (!pin) return '';
    return CryptoJS.SHA256(pin).toString(CryptoJS.enc.Hex);
}

/**
 * 데이터를 AES-256으로 암호화
 * @param {any} data - 저장할 원본 객체/문자열
 * @param {string} key - 보호용 키 (ephemeralPin)
 * @returns {string} - 암호화된 문자열 (Ciphertext)
 */
export function encryptData(data, key) {
    if (!data || !key) return null;
    try {
        const jsonString = JSON.stringify(data);
        const ciphertext = CryptoJS.AES.encrypt(jsonString, key).toString();
        return ciphertext;
    } catch (e) {
        console.error('Encryption Failed', e);
        return null;
    }
}

/**
 * AES-256 암호화된 데이터를 복호화
 * @param {string} ciphertext - 암호화된 문자열
 * @param {string} key - 보호용 키 (ephemeralPin)
 * @returns {any} - 복호화된 원본 객체/문자열
 */
export function decryptData(ciphertext, key) {
    if (!ciphertext || !key) return null;
    try {
        const bytes = CryptoJS.AES.decrypt(ciphertext, key);
        const decryptedString = bytes.toString(CryptoJS.enc.Utf8);
        return JSON.parse(decryptedString);
    } catch (e) {
        console.error('Decryption Failed - Invalid Key or Data?', e);
        return null; // 복호화 키가 틀렸거나 데이터가 손상됨
    }
}
