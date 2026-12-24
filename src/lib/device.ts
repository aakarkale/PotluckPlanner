export type Os = 'ios' | 'mac' | 'android' | 'other'

export function detectOs(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): Os {
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/macintosh/i.test(ua)) return touchPoints > 1 ? 'ios' : 'mac'
  return 'other'
}

/** Whether a calendar file made in the page can be opened. On iPhones and iPads
 *  only Safari hands one to Calendar; other browsers there do nothing. */
export function opensCalendarFiles(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): boolean {
  if (detectOs(ua, touchPoints) !== 'ios') return true
  return /Version\/[\d.]+.* Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo/.test(ua)
}
