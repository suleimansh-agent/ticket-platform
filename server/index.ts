// Small Node server: serves built assets and renders every page with Vike (SSR).
// Dev:  pnpm dev    -> Vite dev middleware with HMR
// Prod: pnpm build && pnpm start
import express, { type NextFunction, type Request, type Response } from 'express'
import { serve as serveTelefunc } from 'telefunc'
import { createDevMiddleware, renderPage } from 'vike/server'
import { getDiscountRepository, getEventRepository, getOrderRepository, getOrganizerRepository } from '../src/data/index.ts'
import { currentOrganizer, organizerRoutes, sessionMiddleware, type RenderPage } from './organizer.ts'
import { ticketRoutes } from './tickets.ts'

const isProduction = process.env.NODE_ENV === 'production'
const root = new URL('..', import.meta.url).pathname
const port = Number(process.env.PORT) || 3000
const host = process.env.HOST || '0.0.0.0'

const app = express()
app.disable('x-powered-by')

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

const render: RenderPage = async (req, res, next, extra = {}) => {
  const pageContext = await renderPage({ urlOriginal: req.originalUrl, organizer: currentOrganizer(res), ...extra })
  const { httpResponse } = pageContext
  if (!httpResponse) return next()
  httpResponse.headers.forEach(([name, value]) => res.setHeader(name, value))
  // A form shown again with errors answers 422, so it isn't mistaken for a success.
  const formErrors = extra.formState && Object.keys(extra.formState.errors).length > 0
  res.status(formErrors && httpResponse.statusCode === 200 ? 422 : httpResponse.statusCode)
  httpResponse.pipe(res)
}

app.use(sessionMiddleware(getOrganizerRepository()))
app.use(
  organizerRoutes({
    events: getEventRepository(),
    organizers: getOrganizerRepository(),
    orders: getOrderRepository(),
    discounts: getDiscountRepository(),
    render,
  }),
)
app.use(ticketRoutes({ render }))

app.get('/{*path}', (req: Request, res: Response, next: NextFunction) => render(req, res, next))

app.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port} (${isProduction ? 'production' : 'development'})`)
})
