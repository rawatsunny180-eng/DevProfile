import { Navigate, Route, Routes } from 'react-router-dom'
import TopBar from './components/TopBar'
import Home from './pages/Home'
import Resume from './pages/Resume'

export default function App() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/resume" element={<Resume />} />
          {/* The profile now lives on the Home page; keep old /profile links working. */}
          <Route path="/profile" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </>
  )
}
