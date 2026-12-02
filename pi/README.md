# The creature robot (Raspberry Pi 5)

Hold the button, ask the creature a question out loud, let go, and he answers through the speaker. The Pi records your voice and sends it to the website (`/api/creature-voice`). Google Gemini hears the question and replies as Mary Shelley's creature, and the Pi speaks the reply. If there's no internet, he answers with an offline line instead of going silent.

You need:

- a Raspberry Pi 5 running Raspberry Pi OS Lite (64-bit)
- a USB microphone
- a speaker (for now the Pi's default output; a USB sound card comes later)
- a push button
- an LED and a 330 Ω resistor
- jumper wires
- your phone's hotspot

## 1. Put the Pi on your phone's hotspot

1. On your phone, turn on the hotspot. Note its name and password.
   - **iPhone:** Settings → Personal Hotspot → turn on **Allow Others to Join** and **Maximize Compatibility**. The Pi connects best on 2.4 GHz.
   - **Android:** set the hotspot band to **2.4 GHz** if your phone has that option.
2. On your laptop, open **Raspberry Pi Imager**. Choose *Raspberry Pi 5* and *Raspberry Pi OS Lite (64-bit)*, then pick your SD card.
3. When it asks to customise the settings, choose **Edit settings** and set these:
   - Hostname: `creature`
   - Username: `likithkumar`, with a password you'll remember
   - Wireless LAN: your **hotspot name and password**, and your country
   - Services tab: turn on **SSH** (use password authentication)
4. Write the card, put it in the Pi, and power it on. Give it a minute or two.
5. Connect your laptop to the **same hotspot**, then open a terminal (PowerShell works on Windows):

   ```
   ssh likithkumar@creature.local
   ```

   If `creature.local` isn't found, look for the Pi's IP address in your phone's hotspot settings (Android lists connected devices) and use `ssh likithkumar@<that IP>`.

To add or change a Wi-Fi network later, run this on the Pi:

```
sudo nmcli device wifi connect "HotspotName" password "HotspotPassword"
```

## 2. Install what the robot needs

On the Pi:

```
sudo apt update
sudo apt install -y python3-venv python3-gpiozero python3-lgpio alsa-utils espeak-ng
mkdir -p ~/creature
```

## 3. Copy the files to the Pi

On your **laptop**, from the `C:\Frankenstein` folder:

```
scp pi/robot_voice.py pi/requirements.txt pi/.env.example pi/creature.service likithkumar@creature.local:~/creature/
```

## 4. Make the Python environment

On the Pi:

```
cd ~/creature
python3 -m venv --system-site-packages venv
venv/bin/pip install -r requirements.txt
```

`--system-site-packages` lets the venv use the `gpiozero` and `lgpio` you installed with apt. The Pi 5 needs `lgpio` for its GPIO pins.

## 5. Wire the button and LED

| Part | Connect | Physical pins |
| --- | --- | --- |
| Button | one leg to **GPIO17**, the other leg to **GND** | pin 11 and pin 9 |
| LED | **GPIO27** → 330 Ω resistor → LED long leg; LED short leg → **GND** | pin 13 and pin 14 |

The button uses the Pi's built-in pull-up resistor, so it needs no extra resistor.

## 6. Find the microphone and speaker

```
arecord -l      # microphones: "card 2 ... device 0" means plughw:2,0
aplay -l        # speakers
```

Test the microphone by recording for 3 seconds, then playing it back:

```
arecord -D plughw:2,0 -f S16_LE -r 16000 -c 1 -d 3 test.wav
aplay test.wav
```

## 7. Fill in the settings

```
cp .env.example .env
nano .env
```

- `SITE_URL`: your Vercel site address, for example `https://your-project.vercel.app` (no slash at the end).
- `DEVICE_KEY`: exactly the same secret you set as `DEVICE_KEY` on Vercel.
- `MIC_DEVICE`: from step 6 (usually `plughw:2,0`).
- `AUDIO_OUT`: leave empty for now. When the USB sound card arrives, run `aplay -l` and put its device here, for example `plughw:3,0`.

Save with Ctrl+O, Enter, then Ctrl+X.

## 8. Test it

Test with the keyboard first, without the button:

```
venv/bin/python robot_voice.py --laptop
```

The robot says **"I am awake."** Then:

1. Press Enter and ask a question.
2. Press Enter again to stop recording.
3. He answers, and the terminal shows what Gemini heard.

Then test with the button and LED:

```
venv/bin/python robot_voice.py
```

The LED behaves like this:

- **solid** while you hold the button and speak
- **blinking** while he thinks
- **off** while he speaks

Press Ctrl+C to stop.

## 9. Start automatically on boot

```
sudo cp creature.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now creature
```

| To… | Run |
| --- | --- |
| Watch what he hears and says | `journalctl -u creature -f` |
| Restart after changing `.env` | `sudo systemctl restart creature` |
| Stop autostart | `sudo systemctl disable --now creature` |

## Optional: a more natural voice with Piper

By default the robot speaks with espeak-ng, in a deep, slow voice. For a more natural voice:

1. Install Piper:

   ```
   venv/bin/pip install piper-tts
   ```

2. Download a voice from <https://huggingface.co/rhasspy/piper-voices>. Pick a low, calm English voice. You need **both** its `.onnx` file and its `.onnx.json` file, and both go in `~/creature/`.
3. Set `PIPER_MODEL` in `.env` to the full path of the `.onnx` file, then restart.

If Piper fails for any reason, the robot falls back to espeak-ng automatically.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| He always gives an "offline" answer | Check the Pi is online (`ping google.com`), that `SITE_URL` is right, and that the site has `GEMINI_API_KEY` set on Vercel. |
| "The website rejected the device key" | `DEVICE_KEY` in `.env` must exactly match `DEVICE_KEY` on Vercel. Redeploy after changing it on Vercel. |
| Silence when he should speak | Run `aplay -l`, set `AUDIO_OUT`, and check the speaker volume with `alsamixer`. |
| "Too short, so ignored" | Keep holding the button for the whole question. |
| Button or LED does nothing | Check the wiring against the table in step 5, and that the service runs as `likithkumar` (who is in the `gpio` group by default). |

## Checking the website without the Pi

From any computer with a WAV file (16 kHz mono):

```
curl -X POST https://your-project.vercel.app/api/creature-voice -H "X-Device-Key: YOUR_KEY" -H "Content-Type: audio/wav" --data-binary @question.wav
```

It answers with `{"heard": "...", "reply": "..."}`.
