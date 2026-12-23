let landingPageSettingsPromise = null;

export async function getLandingPageSettings() {
    if (landingPageSettingsPromise) return landingPageSettingsPromise;

    const backend = import.meta.env.VITE_BACKEND_URL;
    if (!backend) return null;

    landingPageSettingsPromise = fetch(`${backend}/System/GetGeneralSetting_landingpage`, {
        method: "GET",
        headers: { "Content-Type": "application/json", "x-user": "admin" },
    })
        .then(async (response) => {
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data?.message || "Failed to fetch landing page settings");
            }
            return data;
        })
        .catch((error) => {
            // Allow retries later if the current request fails.
            landingPageSettingsPromise = null;
            throw error;
        });

    return landingPageSettingsPromise;
}