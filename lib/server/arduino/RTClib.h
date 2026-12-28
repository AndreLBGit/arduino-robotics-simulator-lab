#pragma once
#include <Wire.h>
class DateTime { public: enum timestampOpt { TIMESTAMP_FULL, TIMESTAMP_TIME, TIMESTAMP_DATE }; DateTime(uint32_t = 946684800); DateTime(uint16_t, uint8_t, uint8_t, uint8_t = 0, uint8_t = 0, uint8_t = 0); DateTime(const char *, const char *); DateTime(const char *); uint16_t year() const; uint8_t month() const; uint8_t day() const; uint8_t hour() const; uint8_t minute() const; uint8_t second() const; uint8_t dayOfTheWeek() const; uint8_t twelveHour() const; uint8_t isPM() const; bool isValid() const; uint32_t unixtime() const; char *toString(char *) const; String timestamp(timestampOpt = TIMESTAMP_FULL) const; };
class RTC_DS3231 { public: bool begin(TwoWire * = &Wire); void adjust(const DateTime &); bool lostPower(); static DateTime now(); };
