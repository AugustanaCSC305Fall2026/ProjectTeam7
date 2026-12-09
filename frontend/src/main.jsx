import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './app-layout.css'
import App from './App.jsx'
import { ToastProvider } from './components/ToastContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
)
