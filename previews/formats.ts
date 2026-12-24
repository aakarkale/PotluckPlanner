/** The files a card comes as. Kept apart from the encoders so that the page can
 *  describe them without loading a video library. */
export const FORMATS = {
  // The still: under WhatsApp's 600 kB with plenty to spare.
  png: { type: 'image/png', width: 1200, height: 630 },
  gif: { type: 'image/gif', width: 600, height: 315 },
  mp4: { type: 'video/mp4', width: 800, height: 420 },
} as const

export type Format = keyof typeof FORMATS
