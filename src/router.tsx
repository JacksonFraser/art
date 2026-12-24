import { ConvexQueryClient } from '@convex-dev/react-query'
import { QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { ConvexProvider } from 'convex/react'
import { LoadError } from './components/LoadError'
import { NotFound } from './components/NotFound'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const convexUrl = import.meta.env.VITE_CONVEX_URL
  if (!convexUrl) {
    throw new Error('VITE_CONVEX_URL is not set. Run `npx convex dev` first.')
  }

  const convex = new ConvexQueryClient(convexUrl)
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        queryKeyHashFn: convex.hashFn(),
        queryFn: convex.queryFn(),
      },
    },
  })
  convex.connect(queryClient)

  const router = createRouter({
    routeTree,
    context: { queryClient, convex: convex.convexClient },
    Wrap: ({ children }) => (
      <ConvexProvider client={convex.convexClient}>{children}</ConvexProvider>
    ),
    defaultPreload: 'intent',
    defaultErrorComponent: LoadError,
    defaultNotFoundComponent: NotFound,
    scrollRestoration: true,
  })
  setupRouterSsrQueryIntegration({ router, queryClient })
  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
