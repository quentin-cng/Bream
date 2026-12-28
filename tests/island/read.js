// For read.json: pictures of a card drawn in the page from its code (made with src/rules/qr.ts), and the question to read.js.
(() => {
  window.CODE = 'BREAM:C1:70DAK*O4$JKH4NQ1NPH6Q10MA150';
  const codes = { card: [
    '1111111011001110101111111',
    '1000001001001100001000001',
    '1011101000001101101011101',
    '1011101011110000101011101',
    '1011101010000011001011101',
    '1000001010001000101000001',
    '1111111010101010101111111',
    '0000000010011101100000000',
    '1000101111110100011111001',
    '1110100111100111111010001',
    '1100111110101011111110110',
    '1011010011111101101101100',
    '0100101101101010011100011',
    '1101110010001110110100000',
    '0001001000110000111101011',
    '0010110010010000000001010',
    '1100111001001110111111001',
    '0000000011001101100010000',
    '1111111010110111101011111',
    '1000001000111100100010011',
    '1011101010001011111110101',
    '1011101000110000100111111',
    '1011101000110110110000010',
    '1000001000110100101110011',
    '1111111010001110111110001',
  ], other: [ // says HELLO WORLD: a code, no card
    '111111100010101111111',
    '100000101110001000001',
    '101110100010101011101',
    '101110100010101011101',
    '101110101011101011101',
    '100000100111001000001',
    '111111101010101111111',
    '000000000000000000000',
    '101010100100100010010',
    '011110001001000010001',
    '000111111101001011000',
    '111101011001110101110',
    '010011110101001110101',
    '000000001010001000101',
    '111111100000100101100',
    '100000100110001101000',
    '101110101100101111111',
    '101110100011010100010',
    '101110101111011101001',
    '100000100001110001011',
    '111111101101011100001',
  ] };

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  // A card of 1080 × 1620 with the code where a card carries it.
  function card(code) {
    const c = canvas(1080, 1620);
    const g = c.getContext('2d');
    g.fillStyle = '#93c0e8';
    g.fillRect(0, 0, 1080, 1620);
    for (let i = 0; i < 400; i += 1) { g.fillStyle = ['#7fa65a', '#c98d4b', '#f6efd8', '#4f6b3c'][i % 4]; g.fillRect(150 + ((i * 97) % 760), 560 + ((i * 53) % 640), 34, 22); }
    const rows = codes[code];
    const m = Math.floor(270 / (rows.length + 8));
    const [left, top] = [870 - (rows.length * m) / 2, 204 - (rows.length * m) / 2].map(Math.round);
    g.fillStyle = '#fff9ec';
    g.fillRect(left - 4 * m, top - 4 * m, (rows.length + 8) * m, (rows.length + 8) * m);
    g.fillStyle = '#3a2718';
    rows.forEach((row, y) => [...row].forEach((on, x) => { if (on === '1') g.fillRect(left + x * m, top + y * m, m, m); }));
    return c;
  }

  // The card somewhere in a picture of a phone's screen: made smaller, turned, with grain over everything.
  function held(code, wide, turn) {
    const c = canvas(1170, 2532);
    const g = c.getContext('2d');
    g.fillStyle = '#ece5dd';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#333';
    g.font = '42px sans-serif';
    for (let y = 120; y < 2500; y += 190) g.fillText('Regarde ce que j’ai reçu !', 60, y);
    g.translate(590, 1300);
    g.rotate((turn * Math.PI) / 180);
    g.drawImage(card(code), -wide / 2, (-wide * 1.5) / 2, wide, wide * 1.5);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const image = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0, seed = 1; i < image.data.length; i += 4) {
      seed = (seed * 48271) % 2147483647;
      const grain = (seed % 41) - 20;
      image.data[i] += grain; image.data[i + 1] += grain; image.data[i + 2] += grain;
    }
    g.putImageData(image, 0, 0);
    return c;
  }

  const pictures = {
    clean: () => card('card'),
    held: () => held('card', 700, 8),
    none: () => { const c = held('card', 700, 8); c.getContext('2d').fillRect(520, 500, 600, 700); return c; },
    other: () => card('other'),
  };
  let asked = 0;
  window.ask = async (kind) => {
    const picture = pictures[kind] ? pictures[kind]().toDataURL('image/jpeg', 0.7) : kind;
    const id = asked += 1;
    const from = performance.now();
    fromApp({ type: 'read', id, picture });
    let answer;
    while (!(answer = app.said.find((m) => m.type === 'read' && m.id === id))) await new Promise((go) => setTimeout(go, 20));
    window.took = Math.round(performance.now() - from);
    window.answer = answer;
    return answer.text === CODE ? 'the card' : answer.text ?? 'nothing';
  };
  window.cut = async () => { const i = new Image(); i.src = answer.small; await i.decode(); return [i.src.slice(0, 23), i.width, i.height]; };
})();
