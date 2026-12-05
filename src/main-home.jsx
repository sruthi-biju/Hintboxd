import React from 'react';
import { createRoot } from 'react-dom/client';
import './hintboxd/hintboxd.css';
import { HintboxdHomeApp } from './hintboxd/HintboxdHomeApp.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HintboxdHomeApp />
  </React.StrictMode>,
);
