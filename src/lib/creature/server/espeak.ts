/**
 * SERVER-ONLY. The robot's real voice: espeak-ng, compiled to WebAssembly, run with the exact
 * command-line settings the Raspberry Pi uses in pi/robot_voice.py.
 *
 * espeak-ng is GPL-3.0-or-later. It runs only inside the server function and is never sent to
 * the browser; visitors receive the WAV it makes, not the program.
 */
import ESpeakNg from 'espeak-ng';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

/** Same as the Pi: voice en-us, speed 140 wpm (-s), pitch 30 (-p), amplitude 200 (-a). */
export const ROBOT_VOICE_ARGS = ['-v', 'en-us', '-s', '140', '-p', '30', '-a', '200'] as const;

/** Longest text accepted, in characters: the same as the longest reply cleanForSpeech() keeps. */
export const MAX_SPEAK_CHARS = 600;

/* The 18 MB WebAssembly file is read and compiled once per server instance, then reused. */
let compiled: Promise<WebAssembly.Module> | null = null;

function loadWasm(): Promise<WebAssembly.Module> {
  if (!compiled) {
    compiled = (async () => {
      const path = createRequire(import.meta.url).resolve('espeak-ng/dist/espeak-ng.wasm');
      return WebAssembly.compile(await readFile(path));
    })();
    // If loading failed, try again on the next request instead of caching the failure.
    compiled.catch(() => (compiled = null));
  }
  return compiled;
}

interface EspeakFS {
  writeFile(path: string, data: string): void;
  readFile(path: string): Uint8Array;
}

/**
 * Speaks `text` in the robot's voice and returns a 22,050 Hz, 16-bit mono WAV.
 * The text goes in through a file (like the Pi's --stdin), so it can never be read as an option.
 * espeak-ng's own console output is discarded, so the text is never logged.
 */
export async function synthesizeRobotVoice(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const wasmModule = await loadWasm();

  // A fresh, short-lived instance per request, so requests never share state.
  const module: { FS?: EspeakFS } & Record<string, unknown> = {
    arguments: [...ROBOT_VOICE_ARGS, '-w', '/reply.wav', '-f', '/reply.txt'],
    print: () => {},
    printErr: () => {},
    preRun: [() => module.FS?.writeFile('/reply.txt', text)],
    instantiateWasm(
      imports: WebAssembly.Imports,
      receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
    ) {
      void WebAssembly.instantiate(wasmModule, imports).then((instance) => receive(instance, wasmModule));
      return {};
    },
  };

  const instance = (await ESpeakNg(module)) as { FS: EspeakFS };
  const wav = instance.FS.readFile('/reply.wav');
  // A valid WAV is a 44-byte header plus audio.
  if (wav.length <= 44) throw new Error('espeak-ng produced no audio');
  // Copy out of the instance's memory into a plain buffer the Response can send.
  return new Uint8Array(wav);
}
