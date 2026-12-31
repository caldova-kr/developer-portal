import '@backstage/cli/asset-types';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@backstage/ui/css/styles.css';
import { SIGN_IN_PATH } from './modules/companyDocs/microsoft';

if (window.location.pathname === SIGN_IN_PATH) {
  // The window that comes back from Microsoft hands its answer to the portal's and closes.
  import('@azure/msal-browser/redirect-bridge').then(m =>
    m.broadcastResponseToMainFrame(),
  );
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    App.createRoot(),
  );
}
