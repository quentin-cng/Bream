// The film of the island that grows (film.js) as a video to send. It is drawn once more on the same canvas, as large as the video, picture after
// picture by a clock of its own: as fast as the phone can, and none is missing where that is slow. The phone's own encoder packs them, and here
// they are laid into an MP4 without sound. The app gets the file and opens the phone's sheet.
//   sendFilm()   from the button in the film
'use strict';

const REEL = {
  width: 360, height: 640, // points: 9 to 16, as phones show it whole
  top: 26, // what stays free above the paper, where others lay their signs
  foot: 84, // and below the island, for the name
  rate: 30, // pictures in a second
  key: 60, // one in so many stands by itself
  patience: 5000, // ms that the encoder may keep one waiting
  part: 3 * 2 ** 17, // bytes that go to the app at once; threes, so that their text needs no end
};
// What phones pack without help, and every other one opens; in a picture that is a multiple of 16 both ways, which some encoders ask for.
const PACKS = [{ codec: 'avc1.42e028', dpr: 2.8, bitrate: 9e6 }, { codec: 'avc1.42e01f', dpr: 2, bitrate: 5e6 }];
const packing = ({ codec, dpr: fine, bitrate }) => ({ codec, width: Math.round(REEL.width * fine), height: Math.round(REEL.height * fine), bitrate, framerate: REEL.rate, avc: { format: 'avc' } });

// A phone that is short of memory closes the graphics process of its browser, and the encoder with it, which then says nothing any more.
const SILENT = 'the encoder stands still';

let reel = null; // while it is drawn: { dpr, on: the canvas has its measure, over: the last picture is there }
const sender = document.getElementById('send');

// Those that this phone can do, the finest first. Outside of the app there is nobody to hand the file to.
const packs = (async () => {
  const can = [];
  if (!Phone.inApp || !window.VideoEncoder) return can;
  for (const pack of PACKS) if ((await VideoEncoder.isConfigSupported(packing(pack)).catch(() => null))?.supported) can.push(pack);
  sender.hidden = !can.length;
  return can;
})();

sender.addEventListener('click', sendFilm);

async function sendFilm() {
  if (!film || crossing || reel) return;
  Phone.feel('light');
  const phone = document.getElementById('phone');
  const says = sender.lastElementChild;
  const before = says.textContent;
  says.textContent = 'Un instant…';
  sender.disabled = true;
  phone.style.setProperty('--sky', `url("${IMG.sky.src}")`);
  phone.classList.add('reel');
  let video = null;
  let gone = false; // whoever left it, or ended it, does not want it any more
  for (const pack of await packs) {
    try {
      video = await drawReel(pack);
      gone = !video;
      break;
    } catch (error) { console.warn('The film could not be packed', pack.codec, error); }
  }
  if (video) {
    await handOver(video).catch((error) => { console.warn('The film could not be handed over', error); video = null; });
  }
  reel = null;
  if (still !== null) ahead = still - performance.now(); // no time is jumped over
  still = null;
  last = now();
  phone.classList.remove('reel');
  resize();
  if (film && (video || gone)) endFilm(true);
  says.textContent = video || gone ? before : 'Ça n’a pas marché';
  if (!video && !gone) { if (film) startFilm(); await breathe(2500); says.textContent = before; }
  sender.disabled = false;
  wake();
}

// All of it as { data, key } for each picture, and what the encoder says of them. null: it was ended on the way.
async function drawReel(pack) {
  let fault = null;
  const pictures = [];
  let about = null;
  const encoder = new VideoEncoder({
    output(chunk, more) {
      about ??= more?.decoderConfig ?? null;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      pictures.push({ data, key: chunk.type === 'key' });
    },
    error(error) { fault = error; },
  });
  try {
    encoder.configure(packing(pack));
    still ??= now();
    last = still;
    reel = { dpr: pack.dpr, on: false, over: false };
    resize();
    if (pale()) makePictures();
    startFilm();
    const long = 1e6 / REEL.rate;
    for (let n = 0; !reel.over; n += 1) {
      if (n % REEL.key === 0 && pale()) throw new Error('the pictures are gone');
      still += 1000 / REEL.rate;
      last = still;
      update(still, 1 / REEL.rate);
      draw(still);
      drawName();
      const picture = new VideoFrame(canvas, { timestamp: Math.round(n * long), duration: Math.round(long), alpha: 'discard' });
      encoder.encode(picture, { keyFrame: n % REEL.key === 0 });
      picture.close();
      const since = performance.now();
      do await breathe(); while (encoder.encodeQueueSize > 3 && !fault && film && performance.now() - since < REEL.patience);
      if (fault) throw fault;
      if (!film || Phone.away) return null;
      if (encoder.encodeQueueSize > 3) throw new Error(SILENT);
    }
    await Promise.race([encoder.flush(), breathe(REEL.patience).then(() => { throw new Error(SILENT); })]);
    if (fault) throw fault;
    if (!film) return null;
    if (!pictures.length || !about?.description) throw new Error('nothing came out of the encoder');
    return mp4(pictures, { ...packing(pack), about });
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}

// Whoever gets it sees where it comes from.
function drawName() {
  const art = document.getElementById('title');
  const w = 104;
  const h = (w * art.naturalHeight) / art.naturalWidth;
  if (h) ctx.drawImage(art, (width - w) / 2, height - 16 - h, w, h);
}

// A browser takes the file as it is. The bridge of a phone takes only text: there it goes in parts, and the view lays them together.
async function handOver(video) {
  if (Phone.browser) { Phone.tell({ type: 'film', file: new Blob([video], { type: 'video/mp4' }) }); return; }
  for (let at = 0; at < video.length; at += REEL.part) {
    const text = await asText(new Blob([video.subarray(at, at + REEL.part)]));
    Phone.tell({ type: 'film', part: text.slice(text.indexOf(',') + 1), first: at === 0, last: at + REEL.part >= video.length });
  }
}

// ---------------------------------------------------------------- the file

// An MP4 is boxes in boxes, each with its length and four letters. What is in it stands before the pictures, so that it plays while it still comes.
function mp4(pictures, { width: wide, height: high, about }) {
  const text = (s) => [...s].map((c) => c.charCodeAt(0));
  const u16 = (...list) => list.flatMap((v) => [(v >> 8) & 255, v & 255]);
  const u32 = (...list) => list.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
  const box = (name, ...parts) => { const inside = parts.flat(); return [...u32(inside.length + 8), ...text(name), ...inside]; };
  const TICKS = REEL.rate * 512; // in a second
  const long = pictures.length * 512;
  const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
  const { description, colorSpace: colour } = about;
  const avcC = [...(ArrayBuffer.isView(description) ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength) : new Uint8Array(description))];
  const code = (list, name) => list[name] ?? 2; // 2: not said
  const colr = colour?.matrix ? box('colr', text('nclx'), u16(
    code({ bt709: 1, bt470bg: 5, smpte170m: 6 }, colour.primaries), code({ bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, colour.transfer), code({ rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }, colour.matrix),
  ), [0]) : []; // never the full range: Safari says so and packs it otherwise, and white came out grey
  const kind = text('isom').concat(u32(512), text('isomiso2avc1mp41'));
  const keys = pictures.flatMap(({ key }, i) => (key ? [i + 1] : []));
  const index = (from) => box('moov',
    box('mvhd', u32(0, 0, 0, TICKS, long, 0x10000), u16(0x100), u16(0), u32(0, 0), matrix, u32(0, 0, 0, 0, 0, 0, 2)),
    box('trak',
      box('tkhd', u32(3, 0, 0, 1, 0, long, 0, 0), u16(0, 0, 0, 0), matrix, u32(wide * 65536, high * 65536)),
      box('mdia',
        box('mdhd', u32(0, 0, 0, TICKS, long), u16(0x55c4, 0)), // in no language
        box('hdlr', u32(0, 0), text('vide'), u32(0, 0, 0), text('Bream'), [0]),
        box('minf',
          box('vmhd', u32(1, 0, 0)),
          box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl',
            box('stsd', u32(0, 1), box('avc1',
              u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(wide, high), u32(0x480000, 0x480000, 0), u16(1), Array(32).fill(0), u16(24, 0xffff),
              box('avcC', avcC), colr)),
            box('stts', u32(0, 1, pictures.length, 512)),
            box('stss', u32(0, keys.length, ...keys)),
            box('stsc', u32(0, 1, 1, pictures.length, 1)),
            box('stsz', u32(0, 0, pictures.length, ...pictures.map(({ data }) => data.length))),
            box('stco', u32(0, 1, from)))))));
  const sum = pictures.reduce((all, { data }) => all + data.length, 0);
  const head = box('ftyp', kind);
  const from = head.length + index(0).length + 8;
  const file = new Uint8Array(from + sum);
  file.set([...head, ...index(from), ...u32(sum + 8), ...text('mdat')]);
  let at = from;
  for (const { data } of pictures) { file.set(data, at); at += data.length; }
  return file;
}
