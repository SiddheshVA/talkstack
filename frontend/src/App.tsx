import { createBrowserRouter, RouterProvider } from 'react-router'

function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-3 px-6">
      <h1 className="text-4xl font-semibold">TalkStack</h1>
      <p>Frontend scaffold is running. Screens come next.</p>
    </main>
  )
}

const router = createBrowserRouter([{ path: '*', element: <HomePage /> }])

export function App() {
  return <RouterProvider router={router} />
}
