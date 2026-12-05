import AppRouter from './router/AppRouter'
import { useUserSync } from './hooks/useUserSync'

function App() {
  // Synchroniser les préférences utilisateur avec les contexts
  useUserSync();
  
  return <AppRouter />
}

export default App
