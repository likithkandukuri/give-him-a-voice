#include <IRremote.hpp>

// ---- Pins ----
const int ENA = 5, IN1 = 7, IN2 = 8;     // left motor
const int ENB = 6, IN3 = 9, IN4 = 10;    // right motor
const int IR_PIN = 11;

// ---- ELEGOO remote buttons ----
const uint8_t BTN_FWD   = 0x46;  // VOL+
const uint8_t BTN_BACK  = 0x15;  // VOL-
const uint8_t BTN_LEFT  = 0x44;  // |<<
const uint8_t BTN_RIGHT = 0x43;  // >>|
const uint8_t BTN_STOP  = 0x40;  // play/pause

// ---- Settings ----
const int SPEED = 255;                  // max speed, no beep
const unsigned long DRIVE_TIME = 3000;  // forward/back per tap (ms)
const unsigned long TURN_TIME  = 600;   // turn per tap (ms)

unsigned long stopAt = 0;

void setMotor(int en, int a, int b, int s) {
  digitalWrite(a, s > 0);
  digitalWrite(b, s < 0);
  analogWrite(en, abs(s));
}

void drive(int l, int r) {
  setMotor(ENA, IN1, IN2, l);
  setMotor(ENB, IN3, IN4, r);
}

void go(int l, int r, unsigned long ms) {
  drive(l, r);
  stopAt = millis() + ms;
}

void setup() {
  Serial.begin(9600);
  int pins[] = {ENA, IN1, IN2, ENB, IN3, IN4};
  for (int p : pins) pinMode(p, OUTPUT);
  IrReceiver.begin(IR_PIN, ENABLE_LED_FEEDBACK);
  drive(0, 0);
  Serial.println("Ready");
}

void loop() {
  if (IrReceiver.decode()) {
    // Ignore noise, only listen to the ELEGOO remote
    if (IrReceiver.decodedIRData.protocol != NEC) {
      IrReceiver.resume();
      return;
    }

    uint8_t cmd = IrReceiver.decodedIRData.command;
    Serial.print("Button: 0x");
    Serial.println(cmd, HEX);

    if (cmd == BTN_FWD)        go(SPEED, SPEED, DRIVE_TIME);
    else if (cmd == BTN_BACK)  go(-SPEED, -SPEED, DRIVE_TIME);
    else if (cmd == BTN_LEFT)  go(-SPEED, SPEED, TURN_TIME);
    else if (cmd == BTN_RIGHT) go(SPEED, -SPEED, TURN_TIME);
    else if (cmd == BTN_STOP)  { drive(0, 0); stopAt = 0; }

    IrReceiver.resume();
  }

  // Auto-stop when time is up
  if (stopAt && millis() > stopAt) {
    drive(0, 0);
    stopAt = 0;
  }
}
