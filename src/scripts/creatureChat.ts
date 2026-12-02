/**
 * Client controller for the Talk to the Creature interface.
 * Replies come from /api/creature (Google Gemini). If anything goes wrong, the
 * creature answers with one of his offline lines instead of showing an error.
 */
import { createApiAdapter } from '../lib/creature/apiAdapter';
import { LIMITS } from '../lib/creature/validation';
import { pickOfflineLine } from '../lib/creature/offlineLines';
import type { ConversationTurn, CreatureAdapter, CreatureReply } from '../lib/creature/types';

/* Minimal typings for the Web Speech recognition API, which is not in every DOM lib. */
interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface RecognitionErrorEvent {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
type RecognitionConstructor = new () => SpeechRecognitionLike;

const READ_ALOUD_KEY = 'ghav-read-aloud';

function getRecognition(): RecognitionConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function readStoredFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function storeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Storage unavailable; the setting simply won't persist.
  }
}

export function initCreatureChat(root: HTMLElement) {
  const $ = <T extends Element>(selector: string) => root.querySelector<T>(selector);

  const form = $<HTMLFormElement>('[data-chat-form]');
  const input = $<HTMLTextAreaElement>('[data-chat-input]');
  const sendButton = $<HTMLButtonElement>('[data-chat-send]');
  const count = $<HTMLElement>('[data-chat-count]');
  const list = $<HTMLOListElement>('[data-chat-list]');
  const log = $<HTMLElement>('[data-chat-log]');
  const pending = $<HTMLElement>('[data-chat-pending]');
  const status = $<HTMLElement>('[data-chat-status]');
  const restartButton = $<HTMLButtonElement>('[data-chat-restart]');
  const micButton = $<HTMLButtonElement>('[data-chat-mic]');
  const micNote = $<HTMLElement>('[data-chat-mic-note]');
  const voiceToggle = $<HTMLButtonElement>('[data-chat-voice-toggle]');
  const voiceLabel = $<HTMLElement>('[data-chat-voice-label]');
  const simulateError = $<HTMLInputElement>('[data-chat-simulate-error]');
  const creatureTemplate = $<HTMLTemplateElement>('template[data-template="creature"]');
  const visitorTemplate = $<HTMLTemplateElement>('template[data-template="visitor"]');
  const chips = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-chat-suggestion]'));

  if (!form || !input || !sendButton || !list || !log || !status || !creatureTemplate || !visitorTemplate) return;

  const adapter: CreatureAdapter = createApiAdapter();
  const readyMessage = 'Ready.';

  /** Testing tools: when ticked, the next request fails once so the offline fallback can be checked. */
  const takeSimulatedFailure = () => {
    if (!simulateError?.checked) return false;
    simulateError.checked = false;
    return true;
  };

  let history: ConversationTurn[] = [];
  let controller: AbortController | null = null;

  /* ---------- Status & layout helpers ---------- */

  const setStatus = (text: string, tone: 'normal' | 'error' = 'normal') => {
    status.textContent = text;
    status.dataset.tone = tone;
  };

  const scrollToEnd = () => {
    log.scrollTop = log.scrollHeight;
  };

  const setBusy = (busy: boolean) => {
    sendButton.disabled = busy;
    chips.forEach((chip) => (chip.disabled = busy));
    if (pending) pending.hidden = !busy;
    root.toggleAttribute('aria-busy', busy);
    if (busy) scrollToEnd();
  };

  const updateCount = () => {
    if (!count) return;
    const length = input.value.length;
    count.textContent = `${length} / ${LIMITS.maxMessageChars}`;
    count.toggleAttribute('data-near-limit', length > LIMITS.maxMessageChars * 0.9);
  };

  /* ---------- Speech output (browser text-to-speech) ---------- */

  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let readAloud = synth ? readStoredFlag(READ_ALOUD_KEY) : false;

  /* The header voice meter: animated while a reply is "spoken", flat otherwise. */
  let speakingTimer: number | undefined;
  const setSpeaking = (on: boolean) => {
    window.clearTimeout(speakingTimer);
    root.toggleAttribute('data-speaking', on);
  };
  /** Without read-aloud, animate for roughly the time it takes to read the reply. */
  const showSpeaking = (text: string) => {
    setSpeaking(true);
    speakingTimer = window.setTimeout(() => setSpeaking(false), Math.min(5000, 900 + text.length * 25));
  };

  const speak = (text: string) => {
    if (!synth) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = synth.getVoices().find((v) => v.lang.startsWith('en'));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.92;
    utterance.pitch = 0.85;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    synth.speak(utterance);
  };

  const syncVoiceToggle = () => {
    if (!voiceToggle) return;
    voiceToggle.setAttribute('aria-pressed', String(readAloud));
    if (voiceLabel) voiceLabel.textContent = `Read aloud: ${readAloud ? 'on' : 'off'}`;
  };

  if (voiceToggle) {
    if (!synth) {
      voiceToggle.setAttribute('aria-disabled', 'true');
      voiceToggle.title = 'This browser cannot read text aloud.';
    }
    syncVoiceToggle();
    voiceToggle.addEventListener('click', () => {
      if (!synth) {
        setStatus('Reading aloud is not supported in this browser. Replies will still appear as text.', 'error');
        return;
      }
      readAloud = !readAloud;
      storeFlag(READ_ALOUD_KEY, readAloud);
      if (!readAloud) synth.cancel();
      syncVoiceToggle();
      setStatus(readAloud ? 'Replies will be read aloud.' : 'Read aloud is off.');
    });
  }

  const wireSpeakButton = (item: Element, text: string) => {
    const button = item.querySelector<HTMLButtonElement>('[data-msg-speak]');
    if (!button || !synth) return;
    button.hidden = false;
    button.setAttribute('aria-label', 'Play this reply aloud');
    button.addEventListener('click', () => speak(text));
  };

  // The server-rendered welcome message.
  const welcome = list.querySelector('.msg');
  if (welcome) wireSpeakButton(welcome, welcome.querySelector('[data-msg-text]')?.textContent ?? '');

  /* ---------- Transcript ---------- */

  const appendMessage = (role: 'creature' | 'visitor', text: string, tag?: string) => {
    const template = role === 'creature' ? creatureTemplate : visitorTemplate;
    const fragment = template.content.cloneNode(true) as DocumentFragment;
    const item = fragment.querySelector('.msg');
    if (!item) return;
    const textEl = item.querySelector('[data-msg-text]');
    if (textEl) textEl.textContent = text;
    const tagEl = item.querySelector<HTMLElement>('[data-msg-tag]');
    if (tagEl) {
      tagEl.textContent = tag ?? '';
      tagEl.hidden = !tag;
    }
    if (role === 'creature') wireSpeakButton(item, text);
    list.append(item);
    scrollToEnd();
  };

  /* ---------- Sending ---------- */

  const request = async (message: string) => {
    controller = new AbortController();
    setBusy(true);
    setStatus('The creature is composing a reply…');

    let result: CreatureReply;
    try {
      if (takeSimulatedFailure()) throw new Error('Simulated failure (testing tools).');
      result = await adapter.send({ message, history }, controller.signal);
    } catch (error) {
      // Start over aborts the request: nothing more to do.
      if (error instanceof DOMException && error.name === 'AbortError') {
        controller = null;
        setBusy(false);
        return;
      }
      // Any other failure: he answers with an offline line instead of breaking.
      result = { reply: pickOfflineLine(), source: 'offline' };
    }

    history = [
      ...history,
      { role: 'visitor' as const, content: message },
      { role: 'creature' as const, content: result.reply },
    ].slice(-LIMITS.maxHistoryTurns);
    appendMessage('creature', result.reply, result.source === 'offline' ? 'Offline reply' : undefined);
    setStatus(
      result.source === 'offline'
        ? 'His live voice couldn’t be reached, so he answered with an offline line.'
        : 'The creature replied.',
    );
    showSpeaking(result.reply);
    if (readAloud) speak(result.reply);
    controller = null;
    setBusy(false);
  };

  const submit = (raw: string) => {
    const message = raw.trim();
    if (controller) return;
    if (!message) {
      setStatus('Type a question first.', 'error');
      input.focus();
      return;
    }
    if (message.length > LIMITS.maxMessageChars) {
      setStatus(`Please keep questions under ${LIMITS.maxMessageChars} characters.`, 'error');
      return;
    }
    stopListening();
    appendMessage('visitor', message);
    input.value = '';
    updateCount();
    void request(message);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(input.value);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submit(input.value);
    }
  });

  input.addEventListener('input', updateCount);

  chips.forEach((chip) =>
    chip.addEventListener('click', () => {
      submit(chip.dataset.chatSuggestion ?? chip.textContent ?? '');
    }),
  );

  restartButton?.addEventListener('click', () => {
    controller?.abort();
    controller = null;
    synth?.cancel();
    setSpeaking(false);
    stopListening();
    history = [];
    list.querySelectorAll('.msg').forEach((item, index) => {
      if (index > 0) item.remove();
    });
    setBusy(false);
    input.value = '';
    updateCount();
    log.scrollTop = 0;
    setStatus('Conversation restarted. ' + readyMessage);
    input.focus();
  });

  /* ---------- Speech input (browser speech recognition) ---------- */

  const Recognition = getRecognition();
  let recognition: SpeechRecognitionLike | null = null;
  let listening = false;

  function stopListening() {
    if (recognition && listening) recognition.stop();
  }

  const setMicNote = (text: string) => {
    if (!micNote) return;
    micNote.textContent = text;
    micNote.hidden = false;
  };

  if (micButton) {
    if (!Recognition) {
      micButton.setAttribute('aria-disabled', 'true');
      micButton.setAttribute('aria-label', 'Voice input is not available in this browser');
      micButton.title = 'Voice input is not available in this browser';
      micButton.addEventListener('click', () => {
        setMicNote(
          'Voice input isn’t supported in this browser. Try a recent version of Chrome, Edge, or Safari, or type your question instead.',
        );
        setStatus('Voice input is not available in this browser.', 'error');
      });
    } else {
      micButton.addEventListener('click', () => {
        if (listening) {
          stopListening();
          return;
        }
        recognition = new Recognition();
        recognition.lang = 'en-US';
        recognition.interimResults = true;
        recognition.continuous = false;
        const startingText = input.value ? `${input.value.trimEnd()} ` : '';

        recognition.onstart = () => {
          listening = true;
          micButton.setAttribute('aria-pressed', 'true');
          micButton.setAttribute('aria-label', 'Stop listening');
          setStatus('Listening… speak your question.');
        };
        recognition.onresult = (event) => {
          const transcript = Array.from(event.results)
            .map((result) => result[0]?.transcript ?? '')
            .join('');
          input.value = (startingText + transcript).slice(0, LIMITS.maxMessageChars);
          updateCount();
        };
        recognition.onerror = (event) => {
          const messages: Record<string, string> = {
            'not-allowed': 'Microphone permission was denied. You can allow it in your browser’s site settings, or type instead.',
            'service-not-allowed': 'Voice input is blocked in this browser. Please type your question instead.',
            'no-speech': 'I didn’t hear anything. Try again, closer to the microphone.',
            'audio-capture': 'No microphone was found. Check that one is connected.',
            network: 'Voice input needs a network connection in this browser.',
          };
          if (event.error === 'aborted') return;
          setStatus(messages[event.error] ?? 'Voice input stopped unexpectedly. Please type instead.', 'error');
        };
        recognition.onend = () => {
          listening = false;
          micButton.setAttribute('aria-pressed', 'false');
          micButton.setAttribute('aria-label', 'Speak your question');
          if (input.value.trim() && status.dataset.tone !== 'error') {
            setStatus('Voice captured. Check your question, then press Send.');
          }
          input.focus();
        };

        setMicNote(
          'Your browser asks for microphone permission. In some browsers, such as Chrome, speech is converted to text by the browser maker’s online service.',
        );
        try {
          recognition.start();
        } catch {
          setStatus('Voice input could not start. Please try again.', 'error');
        }
      });
    }
  }

  updateCount();
  // He greets the visitor when the page opens.
  showSpeaking(welcome?.querySelector('[data-msg-text]')?.textContent ?? '');
}
