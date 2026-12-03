// Tags added to every page's <head>. The icon files are in public/.
export default function Head() {
  return (
    <>
      {/* Browsers that can't show an SVG icon take the .ico (also what they ask for by default). */}
      <link rel="icon" href="/favicon.ico" sizes="32x32" />
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    </>
  )
}
