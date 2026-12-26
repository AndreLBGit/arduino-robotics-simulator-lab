// Only the declarations. clang uses them to check that each sketch is correct C++ for the Arduino IDE.
#pragma once
#include <stddef.h>
#include <stdint.h>
typedef uint8_t byte; typedef bool boolean; typedef unsigned int word;
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define LED_BUILTIN 13
#define CHANGE 1
#define FALLING 2
#define RISING 3
#define LSBFIRST 0
#define MSBFIRST 1
#define DEC 10
#define HEX 16
#define OCT 8
#define BIN 2
#define PI 3.1415926535897932384626433832795
#define abs(x) ((x) > 0 ? (x) : -(x))
#define min(a, b) ((a) < (b) ? (a) : (b))
#define max(a, b) ((a) > (b) ? (a) : (b))
#define constrain(x, a, b) ((x) < (a) ? (a) : ((x) > (b) ? (b) : (x)))
#define bitRead(v, b) (((v) >> (b)) & 1)
#define bitSet(v, b) ((v) |= (1UL << (b)))
#define bitClear(v, b) ((v) &= ~(1UL << (b)))
#define digitalPinToInterrupt(p) ((p) == 2 ? 0 : ((p) == 3 ? 1 : -1))
#define F(s) (s)
enum { A0 = 14, A1, A2, A3, A4, A5 };
#define B00000000 0
#define B00000101 5
#define B00000110 6
#define B00000111 7
#define B00001000 8
#define B00111111 63
#define B01001111 79
#define B01010101 85
#define B01011011 91
#define B01100110 102
#define B01101101 109
#define B01101111 111
#define B01111101 125
#define B01111111 127
#define B10101010 170
void pinMode(uint8_t, uint8_t); void digitalWrite(uint8_t, uint8_t); int digitalRead(uint8_t); int analogRead(uint8_t); void analogWrite(uint8_t, int);
unsigned long millis(); unsigned long micros(); void delay(unsigned long); void delayMicroseconds(unsigned int);
unsigned long pulseIn(uint8_t, uint8_t, unsigned long = 1000000L); void shiftOut(uint8_t, uint8_t, uint8_t, uint8_t); uint8_t shiftIn(uint8_t, uint8_t, uint8_t);
void tone(uint8_t, unsigned int, unsigned long = 0); void noTone(uint8_t); void attachInterrupt(uint8_t, void (*)(), int); void detachInterrupt(uint8_t);
void interrupts(); void noInterrupts(); long random(long); long random(long, long); void randomSeed(unsigned long); long map(long, long, long, long, long);
extern "C" { double sqrt(double); double pow(double, double); double sin(double); double cos(double); double floor(double); double ceil(double); int isnan(double); long lround(double); size_t strlen(const char *); }
class String { public: String(const char * = ""); String(int, int = 10); String(unsigned int, int = 10); String(long, int = 10); String(unsigned long, int = 10); String(double, int = 2); String(char); unsigned int length() const; int toInt() const; float toFloat() const; void trim(); int indexOf(const char *) const; String substring(unsigned, unsigned = 0) const; bool startsWith(const String &) const; char charAt(unsigned) const; char operator[](unsigned) const; String &operator+=(const String &); bool operator==(const String &) const; const char *c_str() const; };
String operator+(const String &, const String &);
class Print { public:
  size_t print(const char *); size_t print(const String &); size_t print(char); size_t print(int, int = 10); size_t print(unsigned int, int = 10); size_t print(long, int = 10); size_t print(unsigned long, int = 10); size_t print(double, int = 2); size_t print(unsigned char, int = 10);
  size_t println(const char *); size_t println(const String &); size_t println(char); size_t println(int, int = 10); size_t println(unsigned int, int = 10); size_t println(long, int = 10); size_t println(unsigned long, int = 10); size_t println(double, int = 2); size_t println(unsigned char, int = 10); size_t println(); size_t write(uint8_t); };
class HardwareSerial : public Print { public: void begin(unsigned long); int available(); int read(); int peek(); void flush(); String readString(); String readStringUntil(char); long parseInt(); float parseFloat(); operator bool(); };
extern HardwareSerial Serial;
