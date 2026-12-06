import React from 'react';
import { createRoot } from 'react-dom/client';
import './quizpop/quizpop.css';
import { QuizPopApp, SESSION_TOKEN_KEY } from './quizpop/QuizPopApp.jsx';
import { loadPublicAnalytics } from './lib/public-analytics.js';

// Check before QuizPop strips a private invite fragment from the address bar.
if (import.meta.env.PROD) loadPublicAnalytics(SESSION_TOKEN_KEY);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QuizPopApp />
  </React.StrictMode>,
);
