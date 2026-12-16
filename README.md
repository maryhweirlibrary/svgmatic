# SVGmatic (MHWPL MakerSpace)

A simple design tool: type words or pick pictures, arrange them on a 12 x 12 cutting mat, then send a cut-ready SVG
to the cutter queue or download it (also works for importing into Tinkercad).

- `public/index.html`: the tool. A project-size dialog draws a red guide box (never cut). Words: 22 fonts grouped by how easy
  they are to weed, size, spacing, curve, rotate, flip. Pictures: 56 icons in `public/icons.js` (Phosphor Icons, MIT).
  Trace: upload a PNG or JPEG, set threshold, smoothness, specks and invert, and add the traced shape (Potrace, runs in the browser).
  Outline: Border (ring cut with the design) or Backing (separate solid shape file). Export: just the design, or keep mat position.
  Links can preset the project: `/?w=5&h=8` (inches) or `/?for=notebook`.
- `public/cutter.html`: staff view for the cutter laptop. Designs in order, Download SVG, Mark cut. Refreshes every 4 seconds.
- `netlify/functions/queue.mts`: the queue server (Netlify Functions + Netlify Blobs). Jobs older than 24 hours are cleared.

Optional: set an environment variable STAFF_CODE (scope: Functions) in Netlify to require a code on the cutter page.

Deploy from a GitHub repo connected to Netlify. GitHub Pages or a Netlify drag-and-drop deploy will publish the pages,
but not the queue server.

Libraries: opentype.js (MIT), paper.js (MIT), Clipper by Angus Johnson (Boost License),
the potrace npm package, a JavaScript port of Peter Selinger's Potrace (GPL-2.0, see public/vendor/POTRACE-LICENSE.txt). Because of Potrace's GPL license, keep this repository public. Font licenses: public/fonts/LICENSES.txt.
