import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/overpass'
import '@fontsource-variable/cairo'
import './styles.css'
import { AppProvider } from './app'
import Shell from './Shell'

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter basename={import.meta.env.BASE_URL}><AppProvider><Shell /></AppProvider></BrowserRouter></StrictMode>)
