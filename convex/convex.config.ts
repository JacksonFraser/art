import authGoogle from '@convex-dev/auth/components/google/convex.config.js'
import auth from '@convex-dev/auth/convex.config.js'
import resend from '@convex-dev/resend/convex.config.js'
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
    /** Set to `open` to let patrons buy. Does nothing until the next three are set. */
    BUYING: v.optional(v.literal('open')),
    STRIPE_SECRET_KEY: v.optional(v.string()),
    /** Proves that a message to /stripe/webhook came from Stripe. */
    STRIPE_WEBHOOK_SECRET: v.optional(v.string()),
    /** The gallery's share of each sale, such as 20. The card fee comes out of it. */
    GALLERY_CUT_PERCENT: v.optional(v.string()),
    /** Emails start once this and EMAIL_FROM are both set. */
    RESEND_API_KEY: v.optional(v.string()),
    /** Who they come from, such as `Art <hello@example.com>`. */
    EMAIL_FROM: v.optional(v.string()),
  },
})

app.use(auth)
app.use(resend)

// Google sends people back to <CONVEX_SITE_URL>/oauth/google/callback.
app.use(authGoogle, {
  httpPrefix: '/oauth/google',
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
})

export default app
