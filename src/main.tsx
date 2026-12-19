import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProvider } from './context/AppContext';
import { TeacherProvider } from './context/TeacherContext';
import './styles.css';
import './magicAnimation.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <TeacherProvider>
        <App />
      </TeacherProvider>
    </AppProvider>
  </StrictMode>,
);
