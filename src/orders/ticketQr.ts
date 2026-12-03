// Server only, so the QR encoder isn't shipped to the browser: the page gets the finished modules.
import { encode } from 'uqr'

/**
 * The QR code for `text` as rows of "1" (dark) and "0" (light) modules, without the quiet zone around it
 * (the `QrCode` component draws that).
 */
export function qrModules(text: string): string[] {
  const { data } = encode(text, { ecc: 'M', border: 0 })
  return data.map((row) => row.map((dark) => (dark ? '1' : '0')).join(''))
}
