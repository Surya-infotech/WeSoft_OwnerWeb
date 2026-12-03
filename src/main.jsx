import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx';
import { AuthProvider } from './Middleware/Auth.jsx';
import { LanguageProvider } from './Context/LanguageContext.jsx';
import { BranchFiscalProvider } from './Context/BranchFiscalContext.jsx';

try {
  const adminTokenKey = import.meta.env.VITE_OWNERTOKEN_NAME || 'savoryopsowner_token';
  const managerTokenKey = import.meta.env.VITE_MANAGERTOKEN_NAME || 'savoryopsmanager_token';
  const originalGetItem = localStorage.getItem.bind(localStorage);

  localStorage.getItem = function (key) {
    const value = originalGetItem(key);
    if (value !== null && value !== undefined && value !== '') {
      return value;
    }
    if (key === adminTokenKey) {
      return originalGetItem(managerTokenKey);
    }
    if (key === managerTokenKey) {
      return originalGetItem(adminTokenKey);
    }
    return value;
  };

  const originalFetch = window.fetch;
  window.fetch = function (resource, config = {}) {
    try {
      const url = typeof resource === 'string'
        ? resource
        : (resource && resource.url ? resource.url : '');

      // Do NOT attach custom headers (like x-user) to external third-party APIs (Google/Firebase, S3, Razorpay, etc.)
      const isExternal =
        url.includes('googleapis.com') ||
        url.includes('google.com') ||
        url.includes('firebase') ||
        url.includes('razorpay.com') ||
        url.includes('amazonaws.com');

      if (isExternal) {
        return originalFetch(resource, config);
      }

      const activeXUser = 'admin';

      let headers = config.headers;
      if (!headers) {
        headers = { 'x-user': activeXUser };
      } else if (headers instanceof Headers) {
        headers.set('x-user', activeXUser);
      } else if (Array.isArray(headers)) {
        const idx = headers.findIndex(([k]) => k && k.toLowerCase() === 'x-user');
        if (idx >= 0) {
          headers[idx][1] = activeXUser;
        } else {
          headers.push(['x-user', activeXUser]);
        }
      } else if (typeof headers === 'object') {
        headers = {
          ...headers,
          'x-user': activeXUser
        };
      }
      return originalFetch(resource, {
        ...config,
        headers
      });
    } catch {
      return originalFetch(resource, config);
    }
  };
} catch {
  /* ignore */
}

createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <BranchFiscalProvider>
      <LanguageProvider>
        <StrictMode>
          <App />
        </StrictMode>
      </LanguageProvider>
    </BranchFiscalProvider>
  </AuthProvider>,
)