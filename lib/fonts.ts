import { DM_Sans } from 'next/font/google'

// Phase 13 Stage 8: the Writing screen's "font choice incl. DM Sans" editor option. A CSS
// variable rather than a global className, so picking it only affects the writing surface, not
// the rest of the app's UI chrome.
export const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' })
