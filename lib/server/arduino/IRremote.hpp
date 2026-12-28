#pragma once
#define ENABLE_LED_FEEDBACK true
#define DISABLE_LED_FEEDBACK false
#define IRDATA_FLAGS_EMPTY 0x00
#define IRDATA_FLAGS_IS_REPEAT 0x01
typedef enum { UNKNOWN = 0, NEC = 8 } decode_type_t;
struct IRData { decode_type_t protocol; uint16_t address; uint16_t command; uint32_t decodedRawData; uint16_t numberOfBits; uint8_t flags; };
class IRrecv { public: IRrecv(); IRrecv(uint8_t); IRData decodedIRData; void begin(uint8_t, bool = false); void enableIRIn(); bool decode(); void resume(); void start(); void stop(); bool isIdle(); const char *getProtocolString(); void printIRResultShort(Print *); };
extern IRrecv IrReceiver;
