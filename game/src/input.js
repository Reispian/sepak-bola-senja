// Keyboard + mouse untuk Sepak Bola Senja. Semua tombol dibaca lewat
// satu set yang diperbarui event keydown/keyup; klik mouse dihitung
// dalam koordinat canvas (canvas diskalakan ke lebar tampilannya).
export function createInput(canvas) {
  const keys = new Set();
  const taps = new Set(); // sekali-tekan: bertahan sampai dibaca pressed()
  const handled = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
  ]);
  let click = null; // {x, y} terakhir, dibaca lalu dihapus pemanggil

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (handled.has(event.code)) event.preventDefault();
    if (!event.repeat) {
      keys.add(codeOf(event));
      taps.add(codeOf(event));
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(codeOf(event));
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  });

  function down(...codes) {
    return codes.some((c) => keys.has(c));
  }

  // Arah gerak dari WASD / panah, ternormalisasi. (0,0) bila diam.
  function moveVector() {
    let x = 0;
    let y = 0;
    if (down('KeyA', 'ArrowLeft')) x -= 1;
    if (down('KeyD', 'ArrowRight')) x += 1;
    if (down('KeyW', 'ArrowUp')) y -= 1;
    if (down('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  return {
    down,
    moveVector,
    takeClick,
    get sprint() {
      return down('ShiftLeft', 'ShiftRight');
    },
    // Sekali tekan: pemanggil memanggil pressed() tiap frame; kunci
    // dihapus dari antrean tekan agar tidak berulang.
    pressed(code) {
      if (!taps.has(code)) return false;
      taps.delete(code);
      return true;
    },
  };
}
