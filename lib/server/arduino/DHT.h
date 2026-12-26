#pragma once
#define DHT11 11
class DHT { public: DHT(uint8_t, uint8_t); void begin(); float readTemperature(bool = false); float readHumidity(); };
