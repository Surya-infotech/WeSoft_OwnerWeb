import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx';
import { AuthProvider } from './Middleware/Auth.jsx';
import { LanguageProvider } from './Context/LanguageContext.jsx';
import { BranchFiscalProvider } from './Context/BranchFiscalContext.jsx';
import { initSecureTokenStorage } from './utils/secureTokenStorage.js';

initSecureTokenStorage({
  ownerTokenKey: import.meta.env.VITE_OWNERTOKEN_NAME || 'savoryopsowner_token',
  managerTokenKey: import.meta.env.VITE_MANAGERTOKEN_NAME || 'savoryopsmanager_token',
  backendUrl: import.meta.env.VITE_BACKEND_URL || '',
});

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