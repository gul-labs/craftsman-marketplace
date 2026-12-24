# TanStack Query test wrapper

For repos that already use TanStack Query and have component tests. Test design, queries,
interaction and request mocking are `craft-testing`.

```tsx
// test/renderWithClient.tsx: React Testing Library + TanStack Query 5
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'

export function renderWithClient(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { ...render(ui, { wrapper }), queryClient }
}
```

- A new client per test is what isolates cases; a shared one leaks cached data between them.
- `retry: false` takes a failing query to its error state at once instead of after backoff; the test
  still has to assert what the screen shows. A query that sets its own `retry` still uses it.
- The `wrapper` option keeps the provider on `rerender`.
