import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

crons.hourly('settle orders', {}, internal.orders.settle)
crons.hourly('close late auctions', {}, internal.auctions.closeLate)
crons.daily('forget old emails', { hourUTC: 17, minuteUTC: 20 }, internal.emails.forget)

export default crons
