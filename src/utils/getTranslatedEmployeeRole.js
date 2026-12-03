const ROLE_TRANSLATION_KEYS = {
    "Manager": "manager",
    "Head Chef": "headchef",
    "Waiter": "waiter",
    "Chef": "chef",
    "Cashier": "cashier",
    "POS Operator": "posoperator",
    "Host": "host",
    "Delivery Driver": "deliverydriver",
};

const getTranslatedEmployeeRole = (role, translations) => {
    if (!role) return "";
    const translationKey = ROLE_TRANSLATION_KEYS[role];
    if (translationKey && translations?.[translationKey]) {
        return translations[translationKey];
    }
    return role;
};

export default getTranslatedEmployeeRole;