// Reproduce the Termux Node build where libuv substitutes ctime for btime.
require('./android.cjs');
const fs = require('node:fs/promises');
const { syncBuiltinESMExports } = require('node:module');
const { lstat, open } = fs;
function asTermux(stat) {
  if (stat?.ctimeNs !== undefined) stat.birthtimeNs = stat.ctimeNs;
  return stat;
}
fs.lstat = async (...args) => asTermux(await lstat(...args));
fs.open = async (...args) => {
  const handle = await open(...args);
  const stat = handle.stat.bind(handle);
  handle.stat = async (...opts) => asTermux(await stat(...opts));
  return handle;
};
syncBuiltinESMExports();
