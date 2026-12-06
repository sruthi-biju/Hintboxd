import React from 'react';
import { createRoot } from 'react-dom/client';
import './hintboxd/hintboxd.css';
import { HostApp } from './hintboxd/HostApp.jsx';
import { loadPublicAnalytics } from './lib/public-analytics.js';

if (import.meta.env.PROD) loadPublicAnalytics();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HostApp />
  </React.StrictMode>,
);
