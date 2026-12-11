import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { SiteContentProvider } from './context/SiteContentContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './style.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <SiteContentProvider>
        <App />
      </SiteContentProvider>
    </AuthProvider>
  </React.StrictMode>
);
