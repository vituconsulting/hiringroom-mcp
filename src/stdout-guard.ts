// Imported first by the entry point. stdout carries the MCP protocol, so any library that
// prints with console.log/info/debug would corrupt it; send those to stderr instead.
const toStderr = (...args: unknown[]) => console.error(...args);
console.log = toStderr;
console.info = toStderr;
console.debug = toStderr;
