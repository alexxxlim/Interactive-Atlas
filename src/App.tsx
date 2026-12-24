import { useState } from 'react'
import { Comparison } from './atlas/comparison/Comparison'
import { AtlasControls, ModeSelector, type AtlasMode } from './atlas/controls/AtlasControls'
import { useAtlasStatus } from './atlas/data/useAtlasStatus'
import { AtlasMap } from './atlas/map/AtlasMap'

export default function App() {
  const [mode, setMode] = useState<AtlasMode>('overview')
  const status = useAtlasStatus()

  return (
    <>
      <a className="skip-link" href="#workspace">К атласу</a>
      <header className="site-header shell" data-mode={mode}>
        <div className="site-intro">
          <div className="project-context">
            <span className="atlas-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <span>Учебный проект по цифровой урбанистике</span>
          </div>
          <h1>Интерактивный атлас <br />регионов РФ</h1>
          <p>Демография и качество жизни в регионах России</p>
        </div>
        <ModeSelector mode={mode} onChange={setMode} />
      </header>
      <main className="atlas-workspace shell" id="workspace" tabIndex={-1} data-mode={mode}>
        <AtlasControls mode={mode} />
        <div className="workspace-main">
          <AtlasMap status={status} />
          {mode === 'comparison' && <Comparison status={status} />}
        </div>
      </main>
      <div className="atlas-band" aria-hidden="true" />
      <footer className="site-footer">
        <div className="footer-inner shell">
          <span className="source-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
              <rect x="3" y="4.5" width="18" height="15" rx="2" />
              <path d="M3 9.5h18M3 14.5h18M10 9.5v10" />
            </svg>
          </span>
          <dl className="footer-source">
            <dt>Источник данных</dt>
            <dd><a href="https://tochno.st/datasets/regions_collection">«Если быть точным»</a></dd>
          </dl>
        </div>
      </footer>
    </>
  )
}
