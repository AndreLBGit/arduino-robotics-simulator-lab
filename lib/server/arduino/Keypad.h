#pragma once
#define makeKeymap(x) ((char *)x)
#define NO_KEY '\0'
typedef enum { IDLE, PRESSED, HOLD, RELEASED } KeyState;
class Keypad { public: Keypad(char *, byte *, byte *, byte, byte); char getKey(); char waitForKey(); bool getKeys(); bool isPressed(char); KeyState getState(); bool keyStateChanged(); void setDebounceTime(unsigned int); void setHoldTime(unsigned int); };
