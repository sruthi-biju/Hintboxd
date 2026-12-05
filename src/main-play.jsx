import React from 'react';
import { createRoot } from 'react-dom/client';
import './quizpop/quizpop.css';
import { QuizPopApp } from './quizpop/QuizPopApp.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QuizPopApp />
  </React.StrictMode>,
);
