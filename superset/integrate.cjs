const fs = require("node:fs"),
  path = require("node:path");
const name = "superset-plugin-chart-kayit";
const dest = path.resolve("packages", name);
fs.cpSync(path.join(__dirname, name), dest, { recursive: true });
const p = JSON.parse(fs.readFileSync("package.json"));
p.dependencies[name] = "file:./packages/" + name;
fs.writeFileSync("package.json", JSON.stringify(p, null, 2) + "\n");
const preset = "src/visualizations/presets/MainPreset.js";
const source = fs.readFileSync(preset, "utf8");
if (!source.includes("ext-kayit-nabzi")) {
  if (!source.includes("plugins: ["))
    throw Error("Expected Superset 4.1 MainPreset");
  fs.writeFileSync(
    preset,
    "import { SupersetPluginChartKayit } from 'superset-plugin-chart-kayit';\n" +
      source.replace(
        "plugins: [",
        "plugins: [\n        new SupersetPluginChartKayit().configure({ key: 'ext-kayit-nabzi' }),",
      ),
  );
}
if (!fs.existsSync("node_modules/" + name))
  fs.symlinkSync("../packages/" + name, "node_modules/" + name, "dir");
fs.copyFileSync(path.join(__dirname, "local.webpack.cjs"), "local.webpack.cjs");
