import '@fontsource-variable/unbounded'
import '@fontsource-variable/montserrat'
import '@fontsource-variable/jetbrains-mono'
import './styles/base.css'
import './styles/parts.css'
import './styles/phone.css'
import './styles/host.css'
import './styles/screen.css'

import { StrictMode, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ConnectionBanner } from './components/Bits.tsx'
import { usePath } from './lib/util.ts'
import { Home } from './views/Home.tsx'
import { Host } from './views/Host.tsx'
import { Play } from './views/Play.tsx'
import { Screen } from './views/Screen.tsx'

function App() {
  const path = usePath()
  const join = path.match(/^\/join\/(\d{6})\/?$/)

  // The presentation scales with the window, everything else with the device's text size.
  const view = path.startsWith('/screen') ? 'screen' : 'app'
  useLayoutEffect(() => {
    document.documentElement.dataset.view = view
  }, [view])

  if (path.startsWith('/screen')) return <Screen />
  return (
    <>
      {path.startsWith('/host') ? <Host /> : path.startsWith('/play') ? <Play /> : <Home key={join?.[1]} pinFromLink={join?.[1]} />}
      <ConnectionBanner />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
