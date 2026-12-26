#pragma once
class TwoWire { public: void begin(); void beginTransmission(uint8_t); uint8_t endTransmission(); size_t write(uint8_t); uint8_t requestFrom(uint8_t, uint8_t); int available(); int read(); };
extern TwoWire Wire;
