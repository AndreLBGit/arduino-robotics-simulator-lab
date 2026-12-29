// For a browser test: the reader of the blocks throws while window.faulty is true.
window.faulty = true;
Object.defineProperty(window, 'AS', {
  configurable: true,
  set(value) {
    const { read } = value.blocks;
    value.blocks.read = code => {
      if (window.faulty) throw new Error('A fault of the reader.');
      return read(code);
    };
    Object.defineProperty(window, 'AS', { value, writable: true, configurable: true });
  }
});
