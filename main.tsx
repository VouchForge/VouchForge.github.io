import { createRoot } from 'react-dom/client'
import Page from './app/page'
import './app/globals.css'
import './app/watch.css'
import './app/launchpad.css'
import './app/transparency.css'
import './app/theme.css'

createRoot(document.getElementById('root')!).render(<Page />)
