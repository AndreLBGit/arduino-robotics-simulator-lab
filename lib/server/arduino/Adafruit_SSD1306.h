#pragma once
#include <Wire.h>
#include <Adafruit_GFX.h>
#define SSD1306_BLACK 0
#define SSD1306_WHITE 1
#define SSD1306_INVERSE 2
#define BLACK 0
#define WHITE 1
#define INVERSE 2
#define SSD1306_EXTERNALVCC 1
#define SSD1306_SWITCHCAPVCC 2
class Adafruit_SSD1306 : public Adafruit_GFX { public: Adafruit_SSD1306(uint8_t, uint8_t, TwoWire * = &Wire, int8_t = -1, uint32_t = 400000UL, uint32_t = 100000UL); bool begin(uint8_t = SSD1306_SWITCHCAPVCC, uint8_t = 0, bool = true, bool = true); void display(); void clearDisplay(); void invertDisplay(bool); void dim(bool); bool getPixel(int16_t, int16_t); void ssd1306_command(uint8_t); };
