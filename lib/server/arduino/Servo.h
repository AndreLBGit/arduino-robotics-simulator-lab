#pragma once
class Servo { public: uint8_t attach(int); uint8_t attach(int, int, int); void detach(); void write(int); void writeMicroseconds(int); int read(); bool attached(); };
