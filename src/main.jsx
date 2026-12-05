import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import { RecipeProvider } from './context/RecipeContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { IngredientProvider } from './context/IngredientContext.jsx'
import { I18nProvider } from './context/I18nContext.jsx'
import { CountryProvider } from './context/CountryContext.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ 
      v7_startTransition: true,
      v7_relativeSplatPath: true 
    }}>
      <ThemeProvider>
        <I18nProvider>
          <CountryProvider>
            <AuthProvider>
              <IngredientProvider>
                <RecipeProvider>
                  <App />
                </RecipeProvider>
              </IngredientProvider>
            </AuthProvider>
          </CountryProvider>
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
