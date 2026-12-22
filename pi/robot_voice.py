#!/usr/bin/env python3
"""Give Him a Voice: the creature robot's voice loop (Raspberry Pi 5).

Hold the button on GPIO17 and speak; let go to send. The recording goes to
SITE_URL/api/creature-voice, where Google Gemini hears it and answers as the
creature, and the reply is spoken through the speaker.

    python robot_voice.py            # button and LED on the Pi
    python robot_voice.py --laptop   # press Enter instead of the button (no GPIO)

Settings come from a .env file next to this script (see .env.example).
"""
from __future__ import annotations

import argparse
import os
import random
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import requests
from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")

SITE_URL = os.environ.get("SITE_URL", "").strip().rstrip("/")
DEVICE_KEY = os.environ.get("DEVICE_KEY", "").strip()
MIC_DEVICE = os.environ.get("MIC_DEVICE", "plughw:2,0").strip()
AUDIO_OUT = os.environ.get("AUDIO_OUT", "").strip()  # empty = the Pi's default output
PIPER_MODEL = os.environ.get("PIPER_MODEL", "").strip()  # optional path to a Piper .onnx voice

BUTTON_PIN = 17
LED_PIN = 27
REQUEST_TIMEOUT = 15  # seconds; longer than the server's 9.5 s across all Gemini models
MIN_RECORDING = 0.4  # seconds; shorter presses count as accidental
MAX_RECORDING = 30  # seconds; arecord stops on its own after this

# Spoken when the internet or the server can't be reached, so he never goes silent.
OFFLINE_LINES = [
    "Forgive me. The storm has scattered my words, and I cannot find them just now. Ask me again in a little while.",
    "I hear you, but my voice is far from me at this moment. Stay a while, and ask once more.",
    "Even the cottagers did not answer me at once. Give me a moment, and try your question again.",
    "My thoughts are lost somewhere in the cold. Speak to me again soon, and I will try to answer.",
    "I am still here, though my words have failed me for now. Please ask again.",
    "Something has silenced me, as the world so often did. Do not walk away yet; ask me once more.",
    "The connection that carries my voice has broken for a moment. Ask me again, and I will try to reply.",
    "I have waited a long time to be heard, and I can wait a moment longer. Please ask me again.",
]


def log(message: str) -> None:
    print(time.strftime("%H:%M:%S"), message, flush=True)


# ---------------------------------------------------------------- light


class Light:
    """The LED on GPIO27: solid while listening, blinking while thinking. Does nothing with --laptop."""

    def __init__(self, enabled: bool) -> None:
        self.led = None
        if enabled:
            from gpiozero import LED

            self.led = LED(LED_PIN)

    def listening(self) -> None:
        if self.led:
            self.led.on()

    def thinking(self) -> None:
        if self.led:
            self.led.blink(on_time=0.15, off_time=0.15)

    def off(self) -> None:
        if self.led:
            self.led.off()


# ---------------------------------------------------------------- recording


def start_recording(path: Path) -> subprocess.Popen:
    """Records 16 kHz mono 16-bit WAV from the USB microphone until stopped."""
    return subprocess.Popen(
        ["arecord", "-q", "-D", MIC_DEVICE, "-f", "S16_LE", "-r", "16000", "-c", "1",
         "-t", "wav", "-d", str(MAX_RECORDING), str(path)],
    )


def stop_recording(process: subprocess.Popen) -> None:
    if process.poll() is None:
        # SIGINT lets arecord finish writing the WAV header properly.
        process.send_signal(signal.SIGINT)
        try:
            process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


# ---------------------------------------------------------------- asking


def ask_creature(wav: bytes) -> str | None:
    """Sends the recording to the website. Returns the reply, or None if it couldn't be reached."""
    if not SITE_URL or not DEVICE_KEY:
        log("SITE_URL or DEVICE_KEY is missing from .env.")
        return None
    try:
        response = requests.post(
            f"{SITE_URL}/api/creature-voice",
            data=wav,
            headers={"Content-Type": "audio/wav", "X-Device-Key": DEVICE_KEY},
            timeout=REQUEST_TIMEOUT,
        )
    except requests.RequestException as error:
        log(f"Could not reach the website ({error.__class__.__name__}).")
        return None

    if response.status_code == 401:
        log("The website rejected the device key. Check DEVICE_KEY matches the one on Vercel.")
        return None
    if not response.ok:
        log(f"The website answered with status {response.status_code}.")
        return None
    try:
        data = response.json()
    except ValueError:
        log("The website sent something that wasn't JSON.")
        return None

    heard = str(data.get("heard") or "").strip()
    reply = str(data.get("reply") or "").strip()
    if heard:
        log(f"Heard: {heard}")
    if data.get("offline"):
        log("No Gemini model answered in time, so the website sent an offline line.")
    return reply or None


# ---------------------------------------------------------------- speaking


def play(wav: Path) -> None:
    command = ["aplay", "-q"]
    if AUDIO_OUT:
        command += ["-D", AUDIO_OUT]
    subprocess.run(command + [str(wav)], check=True, timeout=120)


def find_piper() -> str | None:
    """Piper is used only if it's installed and PIPER_MODEL points to a voice file."""
    if not PIPER_MODEL or not Path(PIPER_MODEL).is_file():
        return None
    beside_python = Path(sys.executable).with_name("piper")
    if beside_python.exists():
        return str(beside_python)
    return shutil.which("piper")


def speak(text: str) -> None:
    log(f"Creature: {text}")
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "reply.wav"

        piper = find_piper()
        if piper:
            try:
                subprocess.run([piper, "-m", PIPER_MODEL, "-f", str(wav)], input=text.encode(),
                               check=True, capture_output=True, timeout=60)
                play(wav)
                return
            except (subprocess.SubprocessError, OSError) as error:
                log(f"Piper didn't work ({error.__class__.__name__}), so using espeak-ng.")

        try:
            # The settings used on the robot: speed 140 wpm (-s), pitch 30 (-p), amplitude 200 (-a).
            subprocess.run(["espeak-ng", "-v", "en-us", "-s", "140", "-p", "30", "-a", "200", "-w", str(wav), "--stdin"],
                           input=text.encode(), check=True, capture_output=True, timeout=60)
            play(wav)
        except (subprocess.SubprocessError, OSError) as error:
            log(f"Could not speak ({error.__class__.__name__}). Check AUDIO_OUT and that espeak-ng is installed.")


# ---------------------------------------------------------------- main loop


def run(laptop: bool) -> None:
    light = Light(enabled=not laptop)
    button = None
    if not laptop:
        from gpiozero import Button

        button = Button(BUTTON_PIN, pull_up=True, bounce_time=0.05)

    speak("I am awake.")
    log("Press Enter to record, then Enter again to stop." if laptop else "Hold the button and speak.")

    try:
        while True:
            if laptop:
                input("\nPress Enter to start recording...")
            else:
                button.wait_for_press()

            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / "question.wav"
                light.listening()
                started = time.monotonic()
                try:
                    recorder = start_recording(path)
                except OSError:
                    light.off()
                    log("Could not start arecord. Is alsa-utils installed?")
                    speak(random.choice(OFFLINE_LINES))
                    continue

                if laptop:
                    input("Recording... press Enter to stop.")
                else:
                    button.wait_for_release()
                stop_recording(recorder)
                light.off()

                if time.monotonic() - started < MIN_RECORDING or not path.exists() or path.stat().st_size <= 44:
                    log("Too short, so ignored. Hold the button while you speak.")
                    continue

                light.thinking()
                reply = ask_creature(path.read_bytes())
                light.off()

            speak(reply or random.choice(OFFLINE_LINES))
    finally:
        light.off()


def main() -> None:
    parser = argparse.ArgumentParser(description="The creature robot's voice.")
    parser.add_argument("--laptop", action="store_true", help="press Enter to record instead of using the GPIO button")
    args = parser.parse_args()
    try:
        run(args.laptop)
    except KeyboardInterrupt:
        log("Goodbye.")


if __name__ == "__main__":
    main()
