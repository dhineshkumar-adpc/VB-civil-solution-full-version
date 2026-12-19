// Builds a private copy of ../index.html for the tests with the license screen switched OFF
// (the real index.html keeps the license gate; only this temporary copy is bypassed).
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'index.html');
const out = path.join(__dirname, '.index.test.html');
function build(opts) {
  opts = opts || {};
  let h = fs.readFileSync(src, 'utf8');
  if (opts.bypass !== false) h = h.replace('/*VBCS_TEST_BYPASS*/false', '/*VBCS_TEST_BYPASS*/true');
  if (opts.keyhash) h = h.replace(/\/\*VBCS_KEYHASH\*\/[\s\S]*?\/\*END_KEYHASH\*\//, "/*VBCS_KEYHASH*/'" + opts.keyhash + "'/*END_KEYHASH*/");
  const f = opts.out || out;
  fs.writeFileSync(f, h);
  return f;
}
module.exports = { file: build(), build, real: src };
