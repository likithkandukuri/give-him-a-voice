# The creature's wheels (Arduino UNO)

The wheels are separate from his voice. An Arduino UNO reads an IR remote and drives the two motors through an L293D motor driver. The Raspberry Pi and Gemini have nothing to do with moving him.

The sketch is [`wheels.ino`](wheels.ino). It needs the **IRremote** library by Armin Joachimsmeyer (version 4 or newer, for `IRremote.hpp`). Install it from the Arduino IDE Library Manager, then upload the sketch to the UNO.

## Controls (ELEGOO remote)

| Button | Action |
| --- | --- |
| VOL+ | Forward for 3 seconds |
| VOL− | Backward for 3 seconds |
| \|<< | Turn left for 0.6 seconds |
| >>\| | Turn right for 0.6 seconds |
| Play/Pause | Stop |

The motors run at full speed and stop on their own when the time is up. Other IR signals are ignored. Open the Serial Monitor at 9600 baud to see each button code.

## Wiring

**L293D motor driver → Arduino**

| L293D pin | Connects to |
| --- | --- |
| 1 (enable 1,2) | D5 |
| 2 (input 1) | D7 |
| 7 (input 2) | D8 |
| 9 (enable 3,4) | D6 |
| 10 (input 3) | D9 |
| 15 (input 4) | D10 |
| 16 (logic power) | 5V |
| 8 (motor power) | 4×AA battery **+** |
| 4, 5, 12, 13 | GND |

The L293D's GND pins, the Arduino's GND, and the AA pack's **−** must all be connected together.

**IR receiver → Arduino**

| IR receiver | Connects to |
| --- | --- |
| Signal | D11 |

## Power

| Source | Powers |
| --- | --- |
| Power bank, USB-C | Raspberry Pi |
| Power bank, USB-A | Arduino UNO |
| 4×AA batteries | the motors, through L293D pin 8 |

The motors run on their own AA batteries, so they don't pull power away from the Pi.
