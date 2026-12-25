import authGoogle from '@convex-dev/auth/components/google/convex.config.js'
import auth from '@convex-dev/auth/convex.config.js'
import { defineApp } from 'convex/server'
import { v } from 'convex/values'

const app = defineApp({
  env: {
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    /** Where the site runs. Google sign-in only ever returns here. */
    SITE_URL: v.optional(v.string()),
    /** Google addresses that may hide and remove work, split by commas. */
    GALLERY_ADMINS: v.optional(v.string()),
    /** Set to `open` to let visitors start an order. Needs payments first. */
    BUYING: v.optional(v.literal('open')),
  },
})

app.use(auth)

// Google sends people back to <CONVEX_SITE_URL>/oauth/google/callback.
app.use(authGoogle, {
  httpPrefix: '/oauth/google',
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
})

export default app
