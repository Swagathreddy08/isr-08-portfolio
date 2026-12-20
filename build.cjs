const fs = require("fs"),
  { buildSync } = require("esbuild");
const src = (f) => fs.readFileSync(f, "utf8"),
  data = (f) => fs.readFileSync(f).toString("base64");
const libs = "node_modules/",
  fonts = libs + "@fontsource/";
const faces = [
  ["barlow-condensed", "Speed", 800, "italic"],
  ["barlow", "Barlow", 500, "normal"],
  ["barlow", "Barlow", 600, "normal"],
  ["barlow", "Barlow", 700, "normal"],
  ["racing-sans-one", "Logo", 400, "normal"],
];
const styles = faces
  .map(
    ([family, id, w, s]) =>
      "@font-face{font-family:" +
      id +
      ";font-weight:" +
      w +
      ";font-style:" +
      s +
      ";font-display:swap;src:url(data:font/woff2;base64," +
      data(
        fonts +
          family +
          "/files/" +
          family +
          "-latin-" +
          w +
          "-" +
          s +
          ".woff2",
      ) +
      ') format("woff2")}',
  )
  .join("\n");
const stills = [0, 1, 2, 3].map(
  (i) => "data:image/webp;base64," + data("angle" + i + ".webp"),
);
const code = buildSync({
  entryPoints: ["car.js"],
  bundle: true,
  write: false,
  minify: true,
  legalComments: "none",
}).outputFiles[0].text;
const licenses = [
  libs + "three",
  fonts + "barlow",
  fonts + "barlow-condensed",
  fonts + "racing-sans-one",
]
  .map((f) => src(f + "/LICENSE"))
  .join("\n");
const html =
  src("page.html")
    .replace("/*fonts*/", () => styles)
    .replace("/*stills*/", () => JSON.stringify(stills))
    .replace("/*car*/", () => code) +
  "\n<!--\n" +
  licenses.replaceAll("-->", "-- >") +
  "\n-->\n";
fs.writeFileSync("index.html", html);
console.log(html.length);
