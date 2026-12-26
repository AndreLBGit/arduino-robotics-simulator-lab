#pragma once
class LiquidCrystal_I2C : public Print { public: LiquidCrystal_I2C(uint8_t, uint8_t, uint8_t); void init(); void backlight(); void noBacklight(); void clear(); void home(); void setCursor(uint8_t, uint8_t); void createChar(uint8_t, uint8_t[]); };
