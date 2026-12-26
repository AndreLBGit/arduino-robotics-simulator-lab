#pragma once
#define NEO_GRB 82
#define NEO_KHZ800 0
class Adafruit_NeoPixel { public: Adafruit_NeoPixel(uint16_t, int16_t, uint16_t); void begin(); void show(); void clear(); void setBrightness(uint8_t); void setPixelColor(uint16_t, uint32_t); void setPixelColor(uint16_t, uint8_t, uint8_t, uint8_t); void fill(uint32_t); uint16_t numPixels() const; static uint32_t Color(uint8_t, uint8_t, uint8_t); static uint32_t ColorHSV(uint16_t, uint8_t = 255, uint8_t = 255); };
