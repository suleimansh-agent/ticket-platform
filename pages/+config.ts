import vikeReact from 'vike-react/config'
import type { Config } from 'vike/types'

// Server-side rendering for every page (vike-react's default), with
// client-side navigation after the first load.
export default {
  extends: [vikeReact],
  title: 'Tixly',
  description: 'Find events and buy tickets.',
  lang: 'en',
  // The signed-in organizer (or null), set by the server; the header shows it.
  passToClient: ['organizer'],
} satisfies Config
