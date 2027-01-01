// For friends.json. Who the island on this phone is of (be('lea') starts the app anew as theirs), what is sent is caught, and a picture can
// be chosen: __pick = a data: address, null: one closes the choice. Runs in the app and in the island's frame, after noon.js.
(() => {
  const who = sessionStorage.getItem('who') || 'me';
  outside(who.endsWith('-night') ? 22.5 : 12);
  if (window.top !== window) return;

  navigator.canShare = () => false; // no share sheet here: what is sent is downloaded
  if (sessionStorage.getItem('walled')) self.origin = 'null'; // a page that lets nothing out: the app then neither shares nor saves
  const follow = HTMLAnchorElement.prototype.click;
  const asData = (blob) => new Promise((done) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.readAsDataURL(blob); });
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download) return follow.call(this);
    window.__name = this.download;
    fetch(this.href).then((answer) => answer.blob()).then(asData).then((data) => { window.__sent = data; });
  };
  const press = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type !== 'file') return press.call(this);
    if (!window.__pick) { this.oncancel?.(); return; }
    fetch(window.__pick).then((answer) => answer.blob()).then((blob) => {
      const list = new DataTransfer();
      list.items.add(new File([blob], 'photo', { type: blob.type }));
      this.files = list.files;
      this.onchange();
    });
  };

  const load = async (data) => { const image = new Image(); image.src = data; await image.decode(); return image; };
  window.be = (name) => {
    sessionStorage.setItem('who', name);
    sessionStorage.removeItem('seeded');
    window.__gone = true;
    setTimeout(() => location.reload(), 0);
    return name;
  };
  window.keep = () => JSON.parse(localStorage.getItem('bream-app-keep'));
  window.pictured = (evening = false) => Boolean(keep()?.shots.some((shot) => shot.evening === evening));
  window.game = (name) => document.querySelector('iframe').contentWindow.eval(name);
  window.sizeOf = async (data) => { const image = await load(data); return `${data.slice(5, data.indexOf(';'))} ${image.width}x${image.height}`; };
  // As a messenger leaves it: 40 % as wide, a poor JPEG.
  window.shrink = async (data, name) => {
    const image = await load(data);
    const canvas = document.createElement('canvas');
    canvas.width = image.width * 0.4;
    canvas.height = image.height * 0.4;
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const small = canvas.toDataURL('image/jpeg', 0.3);
    sessionStorage.setItem(`card:${name}`, small);
    return `${canvas.width}x${canvas.height}, ${Math.round(small.length * 0.75 / 1024)} KB`;
  };
  window.plain = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 800;
    const paint = canvas.getContext('2d');
    paint.fillStyle = '#9ccbf3';
    paint.fillRect(0, 0, 600, 800);
    paint.fillStyle = '#5d8f3f';
    paint.fillRect(100, 300, 400, 200);
    return canvas.toDataURL('image/jpeg', 0.9);
  };
  window.newer = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMYAAADGCAAAAACs8KCBAAABnElEQVR42u3bQRKCMAwFUO5/aT2AY+anBbTldeWgUN4mkzTxeG2xDgwMDAwMDAwMDAwMDAwMDAyMTRlHvD7v+vac5Eq+FwYGBkZ9W/el62eO7YWBgYFRB8T8N3UQH9sLAwMDY57x7Ur9fAwMDIz7A27jJTAwMDBuKWLn08G/qMUxMDAWZOSH9fOf/6K/gYGBsRSjPe5Q8rrh9WczIxgYGEsx8oA4lg7mwR0DAwNjLIBeV9zWYxwYGBgYyW1jTcq8eXnTqSEGBsamjEaiFg9kdBNTDAwMjPkXOqtkxcDAwBg7bksO+pO/JnbL5pNPDTEwMLZmJCGyDsTd5PIH/Q0MDIxlGUlx2wUk1y8ctcfAwHgMY6YcHRvgwMDAwJhZ3RI0OYw7oYjFwMDYmjEfHPOksNtywMDAwEhu6zYM8qA82FTAwMB4PCMvULvJX95suKS/gYGB8XhGfiRX//K01BADAwMjTgrrXfJvMTAwMMYO92eGLS4fYMXAwNiUMVZwdoctuqEZAwMDY8WFgYGBgYGBgYGBgYGBgYGBgbH4egOAbubrzjqPOAAAAABJRU5ErkJggg=='; // the code « BREAM:C2LATER »
  // The picture that was sent, alone over everything, to be looked at; without it, away again.
  window.full = (data) => {
    document.getElementById('full')?.remove();
    if (!data) return 0;
    const image = new Image();
    image.id = 'full';
    image.src = data;
    image.style.cssText = 'position:fixed;left:0;top:0;width:360px;height:540px;z-index:99';
    document.body.append(image);
    return image.decode().then(() => 1);
  };

  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  const price = { house: 3000, grove: 1500, garden: 2000, pond: 2000, prairie: 1000, puits: 1500, etal: 2500, verger: 2500, fontaine: 3000, serre: 3500, chaumiere: 4000, kiosque: 4000, botte: 4500, boulangerie: 5000, cabane: 5500, moulin: 6000, montgolfiere: 6500, phare: 7500, observatoire: 8000, 'maison-3': 7000 };
  const islands = {
    me: ['Camille', 'grove garden pond house moulin'],
    lea: ['Léa', 'grove garden pond'],
    marc: ['Marc', 'maison-3 prairie grove puits garden pond etal verger fontaine serre chaumiere kiosque botte boulangerie cabane moulin montgolfiere phare observatoire'],
    aicha: ['Aïcha', 'grove garden pond house chaumiere kiosque boulangerie serre'],
    long: ['Jean-Baptiste de Villard', 'phare observatoire montgolfiere cabane verger fontaine puits'],
    anon: ['', 'prairie etal pond botte'],
  };
  const [name, ids] = islands[who.split('-')[0]];
  const pieces = ids.split(' ').map((id, i) => ({
    id, order: i, paint: who.startsWith('me') && id === 'moulin' ? 5300 : price[id],
    x: Math.floor(i / 3) + (i % 3 === 1 ? 1 : 0), y: Math.floor(i / 3) + (i % 3 === 2 ? 1 : 0),
  }));
  const day = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
  const was = keep();
  localStorage.removeItem('bream-app-picture');
  localStorage.setItem('bream-example-health', '"asked"');
  localStorage.setItem('bream-island-own', JSON.stringify({ pieces, order: pieces.length, bank: 0, walked: 13800, seen: true, day: { key: day, phone: 0, finger: 0 }, hints: { spare: 1 }, linked: true, book: { since: Date.now(), counted: 0 } }));
  localStorage.setItem('bream-app-keep', JSON.stringify({
    v: 1, first: day, name, goals: [{ from: '2026-12-01', steps: 9000 }], rest: 2, gentle: who.endsWith('-gentle'), seen: { goal: day },
    // What has come to Camille stays with her.
    ...(who.startsWith('me') && was?.name === name ? { cards: was.cards, postcard: was.postcard } : null),
  }));
})();
