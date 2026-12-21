// Local demo build: limit worker count, omit source maps and minification.
const config = require("./webpack.config.js");
config.devtool = false;
config.optimization.minimize = false;
config.plugins = config.plugins.filter(
  (p) => !p.constructor.name.includes("ForkTsChecker"),
);
config.parallelism = 12;
for (const rule of config.module.rules)
  if (Array.isArray(rule.use))
    rule.use = rule.use.map((loader) =>
      loader === "thread-loader" ? { loader, options: { workers: 2 } } : loader,
    );
module.exports = config;
