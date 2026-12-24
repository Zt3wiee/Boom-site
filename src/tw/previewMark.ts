/** Invisible marks around a text, so the editor's preview can find where each text ended up on the real page without
    any change to the page itself. Used only inside the editor; the public website never contains them. */
const DIGITS = ['\u200b', '\u200c', '\u200d', '\u2060']
const START = '\u2063', END = '\u2064', LEN = 5
export const mark = (text: string, index: number) =>
  START + Array.from({ length: LEN }, (_, i) => DIGITS[(index >> (2 * (LEN - 1 - i))) & 3]).join('') + text + END
export const readMark = (digits: string) => [...digits].reduce((n, d) => n * 4 + DIGITS.indexOf(d), 0)
const D = `[${DIGITS.join('')}]{${LEN}}`
export const WHOLE = () => new RegExp(`${START}(${D})([^${START}${END}]*)${END}`, 'g')
export const OPEN = () => new RegExp(`${START}(${D})`)
export const unmark = (v: string) => v.replace(new RegExp(`${START}${D}|${END}`, 'g'), '')
