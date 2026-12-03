/**
 * MUI GlobalStyles: aligns legacy Bootstrap / custom buttons used across Owner pages
 * with the same MUI tokens as AdminPanel (`var(--primary-color)`, surfaces, radius).
 * AdminPanel pages are mostly MUI; Owner still mixes Bootstrap — this bridges the gap.
 */
export const bootstrapMuiBridgeStyles = {
    ".owner-app-main": {
        backgroundColor: "var(--body-background-color)",
    },
    ".add-new-btn": {
        fontFamily: '"Poppins", system-ui, sans-serif',
        fontWeight: 600,
        textTransform: "none",
        borderRadius: "10px",
        padding: "10px 20px",
        border: "none",
        cursor: "pointer",
        fontSize: "16px",
        color: "#fff",
        backgroundColor: "var(--primary-color)",
        boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
        transition: "background-color 0.2s ease, box-shadow 0.2s ease",
        "&:hover": {
            backgroundColor: "color-mix(in srgb, var(--primary-color) 88%, black)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.14)",
        },
        "&:disabled": {
            opacity: 0.6,
            cursor: "not-allowed",
        },
    },
    ".export-pdf-btn": {
        fontFamily: '"Poppins", system-ui, sans-serif',
        fontWeight: 600,
        textTransform: "none",
        borderRadius: "10px",
        padding: "8px 16px",
        border: "1px solid var(--primary-color)",
        cursor: "pointer",
        fontSize: "14px",
        color: "var(--primary-color)",
        backgroundColor: "var(--form-input-color)",
        transition: "background-color 0.2s ease, color 0.2s ease",
        "&:hover:not(:disabled)": {
            backgroundColor: "color-mix(in srgb, var(--primary-color) 12%, white)",
        },
        "&:disabled": {
            opacity: 0.55,
            cursor: "not-allowed",
        },
    },
    ".btn.btn-primary, .btn-primary": {
        borderRadius: "10px",
        fontWeight: 600,
        textTransform: "none",
        backgroundColor: "var(--primary-color)",
        borderColor: "var(--primary-color)",
        "&:hover, &:focus": {
            backgroundColor: "color-mix(in srgb, var(--primary-color) 88%, black)",
            borderColor: "color-mix(in srgb, var(--primary-color) 88%, black)",
        },
    },
    ".btn.btn-success, .btn-success, .submit-btn": {
        borderRadius: "10px",
        fontWeight: 600,
        textTransform: "none",
        backgroundColor: "var(--primary-color)",
        borderColor: "var(--primary-color)",
        "&:hover, &:focus": {
            backgroundColor: "color-mix(in srgb, var(--primary-color) 88%, black)",
            borderColor: "color-mix(in srgb, var(--primary-color) 88%, black)",
        },
    },
    ".btn.btn-secondary, .btn-secondary, .cancelbtn": {
        borderRadius: "10px",
        fontWeight: 600,
        textTransform: "none",
    },
    ".btn.btn-danger, .btn-danger, .deletebtn": {
        borderRadius: "10px",
        fontWeight: 600,
        textTransform: "none",
    },
    "input.form-control, select.form-select, textarea.form-control": {
        borderRadius: "10px",
    },
    "input.form-control:focus, select.form-select:focus, textarea.form-control:focus": {
        borderColor: "var(--primary-color)",
        boxShadow: "0 0 0 0.2rem color-mix(in srgb, var(--primary-color) 28%, transparent)",
    },
    /* Bootstrap dropdowns: keep label text readable on hover/active (theme colors can clash). */
    ".dropdown-menu": {
        color: "var(--text-color)",
        backgroundColor: "var(--background-color)",
        "--bs-dropdown-color": "var(--text-color)",
        "--bs-dropdown-bg": "var(--background-color)",
        "--bs-dropdown-link-color": "var(--text-color)",
        "--bs-dropdown-link-hover-color": "var(--text-color)",
        "--bs-dropdown-link-hover-bg": "color-mix(in srgb, var(--primary-color) 12%, var(--background-color))",
        "--bs-dropdown-link-active-color": "var(--text-color)",
        "--bs-dropdown-link-active-bg": "color-mix(in srgb, var(--primary-color) 18%, var(--background-color))",
        "--bs-dropdown-link-disabled-color": "var(--muted-text)",
    },
    ".dropdown-menu .dropdown-item": {
        color: "var(--text-color)",
    },
    ".dropdown-menu .dropdown-item:hover, .dropdown-menu .dropdown-item:focus": {
        color: "var(--text-color)",
        backgroundColor: "color-mix(in srgb, var(--primary-color) 12%, var(--background-color))",
    },
    ".dropdown-menu .dropdown-item.active, .dropdown-menu .dropdown-item:active, .dropdown-menu .dropdown-item.show": {
        color: "var(--text-color)",
        backgroundColor: "color-mix(in srgb, var(--primary-color) 18%, var(--background-color))",
    },
    "select.form-select, select:not([multiple])": {
        color: "var(--text-color)",
        backgroundColor: "var(--form-input-color)",
    },
};
