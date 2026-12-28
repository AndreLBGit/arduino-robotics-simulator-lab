#pragma once
#ifndef PROGMEM
#define PROGMEM
#endif
class Adafruit_GFX : public Print { public: Adafruit_GFX(int16_t, int16_t); void drawPixel(int16_t, int16_t, uint16_t); void drawLine(int16_t, int16_t, int16_t, int16_t, uint16_t); void drawFastHLine(int16_t, int16_t, int16_t, uint16_t); void drawFastVLine(int16_t, int16_t, int16_t, uint16_t);
  void drawRect(int16_t, int16_t, int16_t, int16_t, uint16_t); void fillRect(int16_t, int16_t, int16_t, int16_t, uint16_t); void drawRoundRect(int16_t, int16_t, int16_t, int16_t, int16_t, uint16_t); void fillRoundRect(int16_t, int16_t, int16_t, int16_t, int16_t, uint16_t);
  void drawCircle(int16_t, int16_t, int16_t, uint16_t); void fillCircle(int16_t, int16_t, int16_t, uint16_t); void drawTriangle(int16_t, int16_t, int16_t, int16_t, int16_t, int16_t, uint16_t); void fillTriangle(int16_t, int16_t, int16_t, int16_t, int16_t, int16_t, uint16_t);
  void drawBitmap(int16_t, int16_t, const uint8_t[], int16_t, int16_t, uint16_t); void drawBitmap(int16_t, int16_t, const uint8_t[], int16_t, int16_t, uint16_t, uint16_t); void drawChar(int16_t, int16_t, unsigned char, uint16_t, uint16_t, uint8_t); void drawChar(int16_t, int16_t, unsigned char, uint16_t, uint16_t, uint8_t, uint8_t);
  void fillScreen(uint16_t); void setCursor(int16_t, int16_t); int16_t getCursorX() const; int16_t getCursorY() const; void setTextSize(uint8_t); void setTextSize(uint8_t, uint8_t); void setTextColor(uint16_t); void setTextColor(uint16_t, uint16_t); void setTextWrap(bool); void cp437(bool = true); void setRotation(uint8_t); uint8_t getRotation() const; int16_t width() const; int16_t height() const; };
