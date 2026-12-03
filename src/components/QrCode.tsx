/** Light modules around the code, which scanners need to find it (4 is what the QR standard asks for). */
const QUIET_ZONE = 4

export interface QrCodeProps {
  /** Rows of "1" (dark) and "0" (light) modules, as made by `qrModules` on the server. */
  rows: readonly string[]
  /** What the code holds, for people who can't see it. */
  label: string
  /** Width and height in CSS pixels. */
  size?: number
}

/** A QR code as one SVG path: crisp at any size and when printed. */
export function QrCode({ rows, label, size = 240 }: QrCodeProps) {
  const extent = rows.length + QUIET_ZONE * 2
  let path = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '1') continue
      // Runs of dark modules become one rectangle.
      let end = x
      while (row[end + 1] === '1') end++
      path += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h${end - x + 1}v1h${-(end - x + 1)}z`
      x = end
    }
  })
  return (
    <svg
      className="qr-code"
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${extent} ${extent}`}
      shapeRendering="crispEdges"
    >
      <rect width={extent} height={extent} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
