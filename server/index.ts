// Small Node server: serves built assets and renders every page with Vike (SSR).
// Dev:  pnpm dev    -> Vite dev middleware with HMR
// Prod: pnpm build && pnpm start
import express from 'express'
import { serve as serveTelefunc } from 'telefunc'
import { createDevMiddleware, renderPage } from 'vike/server'

const isProduction = process.env.NODE_ENV === 'production'
const root = new URL('..', import.meta.url).pathname
const port = Number(process.env.PORT) || 3000
const host = process.env.HOST || '0.0.0.0'

const app = express()

if (isProduction) {
  app.use(express.static(`${root}dist/client`, { index: false }))
} else {
  const { devMiddleware } = await createDevMiddleware({ root })
  app.use(devMiddleware)
}

// Telefunc: remote calls from the browser to server functions in *.telefunc.ts files.
app.post('/_telefunc', async (req, res, next) => {
  try {
    const httpResponse = await serveTelefunc({
      url: req.originalUrl,
      method: req.method,
      readable: req,
      headers: req.headers,
    })
    res.status(httpResponse.statusCode)
    httpResponse.headers.forEach(([name, value]) => res.setHeader(name, value))
    await httpResponse.pipe(res)
  } catch (err) {
    next(err)
  }
})

app.get('/{*path}', async (req, res, next) => {
  try {
    const pageContext = await renderPage({ urlOriginal: req.originalUrl })
    const { httpResponse } = pageContext
    if (!httpResponse) return next()
    httpResponse.headers.forEach(([name, value]) => res.setHeader(name, value))
    res.status(httpResponse.statusCode)
    httpResponse.pipe(res)
  } catch (err) {
    next(err)
  }
})

app.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port} (${isProduction ? 'production' : 'development'})`)
})
