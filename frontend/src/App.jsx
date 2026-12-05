import { Route, Routes } from 'react-router-dom'
import TopBar from './components/TopBar'
import Home from './pages/Home'
import Profile from './pages/Profile'
import Resume from './pages/Resume'

export default function App() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </>
  )
}
