import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

crons.hourly('settle orders', {}, internal.orders.settle)
crons.hourly('close late auctions', {}, internal.auctions.closeLate)

export default crons
