/** The espeak-ng package (an Emscripten build of the espeak-ng command line) ships no types. */
declare module 'espeak-ng' {
  /** Runs espeak-ng with `module.arguments` and resolves to the Emscripten module (with its FS). */
  const ESpeakNg: (module?: Record<string, unknown>) => Promise<unknown>;
  export default ESpeakNg;
}
