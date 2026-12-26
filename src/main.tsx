import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/plus-jakarta-sans/wght.css'
import '@fontsource-variable/noto-sans-devanagari/wght.css'
import '@fontsource-variable/noto-sans-tamil/wght.css'
import '@fontsource-variable/noto-sans-telugu/wght.css'
import '@fontsource-variable/noto-sans-bengali/wght.css'
import '@fontsource-variable/noto-sans-gujarati/wght.css'
import '@fontsource-variable/noto-sans-kannada/wght.css'
import '@fontsource-variable/noto-sans-malayalam/wght.css'
import '@fontsource-variable/noto-sans-gurmukhi/wght.css'
import '@fontsource-variable/noto-sans-oriya/wght.css'
import '@fontsource-variable/fraunces/wght.css'
import './styles.css'
import { App } from './App'
import { Walkthrough } from './Walkthrough'

document.documentElement.dataset.theme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'
const client = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <QueryClientProvider client={client}>
      {location.pathname === '/demo' || location.pathname === '/demo/' ? <Walkthrough /> : <App />}
    </QueryClientProvider>
  </BrowserRouter>,
)
