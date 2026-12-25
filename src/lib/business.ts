/**
 * Who runs the gallery, as its terms, refund and privacy pages say it. Until
 * every line is filled in, and `checked` is true, those pages show the gaps and
 * say that they're drafts.
 */
export const business = {
  /** The registered name of the person or company, not just "Art". */
  name: '',
  abn: '',
  /** Where people write to. Anyone can see it. */
  email: '',
  /** The state whose law applies, such as "New South Wales". */
  state: '',
  /** The gallery's share of a sale, such as "20%". Match GALLERY_CUT_PERCENT. */
  share: '',
  /** When the pages last changed, such as "1 February 2027". */
  updated: '',
  /** A lawyer has read them. */
  checked: false,
}

export const isDraft = Object.values(business).some((value) => !value)

/** What the pages promise. A test checks that the backend keeps to it. */
export const promises = {
  payWithinMinutes: 30,
  sendWithinDays: 30,
  arrivesWithinDays: 14,
  winnerPaysWithinDays: 2,
  keepEmailsForDays: 30,
}
