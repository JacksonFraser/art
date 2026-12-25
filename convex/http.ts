import { httpRouter } from 'convex/server'
import { webhook } from './payments'

const http = httpRouter()

http.route({ path: '/stripe/webhook', method: 'POST', handler: webhook })

export default http
