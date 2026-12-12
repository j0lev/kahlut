// Runs before the server starts. Plain JavaScript on purpose: it has to work on the old Node versions it warns about.
var need = [22, 18]
var have = process.versions.node.split('.').map(Number)

if (have[0] < need[0] || (have[0] === need[0] && have[1] < need[1])) {
  console.error(
    [
      '',
      'kahluht needs Node.js ' + need.join('.') + ' or newer. This terminal uses Node.js ' + process.versions.node + ':',
      '  ' + process.execPath,
      '',
      'The server runs its TypeScript files directly, which older versions cannot do',
      '(they stop with: TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".ts").',
      '',
      '`which -a node` lists every Node.js installation in your PATH. The first one wins.',
      '',
    ].join('\n'),
  )
  process.exit(1)
}
