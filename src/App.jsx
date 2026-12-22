import { useEffect, useRef } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import RootLayout from './layout/RootLayout'
import { playIntro } from './lib/intro'
import { startWall } from './lib/wall'
import AllProjects from './pages/AllProjects'
import DetailRoute from './pages/DetailRoute'
import HomePage from './pages/HomePage'
import NotFound from './pages/NotFound'

// Router at module scope — never recreated on re-renders.
// Every project / experience lives at /:slug (e.g. /smokescreen, /chatspark, /jaytech).
const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <NotFound />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/all-projects', element: <AllProjects /> },
      // Old standalone routes now live as sections on the home page
      { path: '/aboutme', element: <Navigate to="/#about-me" replace /> },
      { path: '/projects', element: <Navigate to="/#projects" replace /> },
      { path: '/:slug', element: <DetailRoute /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

const App = () => {
  const canvas = useRef(null)
  useEffect(() => {
    // both run once per page load, however often this mounts
    startWall(canvas.current)
    playIntro()
  }, [])

  return (
    <>
      <canvas ref={canvas} id="wall" aria-hidden="true" />
      <RouterProvider router={router} />
    </>
  )
}

export default App
