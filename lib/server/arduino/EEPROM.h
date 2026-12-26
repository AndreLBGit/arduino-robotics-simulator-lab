#pragma once
class EEPROMClass { public: uint8_t read(int); void write(int, uint8_t); void update(int, uint8_t); int length(); };
extern EEPROMClass EEPROM;
