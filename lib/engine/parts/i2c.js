// The electrical elements of an I2C module: its load, and the pull-up resistors of SDA and SCL.
export const i2cElements = loadOhms => [
  { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: loadOhms },
  { id: 'u1', t: 'R', a: 'SDA', b: 'VCC', r: 4700 },
  { id: 'u2', t: 'R', a: 'SCL', b: 'VCC', r: 4700 }
];
