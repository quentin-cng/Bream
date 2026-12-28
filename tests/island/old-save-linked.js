// An island as the version of 26 December 2026 wrote it, linked with Health. It has to load for ever:
// never change it. Health has counted 1 570 steps more since then.
if (!localStorage.getItem('app-saves')) {
  localStorage.setItem('app-saves', JSON.stringify({ own: "{\"pieces\":[{\"id\":\"grove\",\"x\":0,\"y\":0,\"paint\":1500,\"order\":0,\"who\":[\"zephyr\"]},{\"id\":\"garden\",\"x\":0,\"y\":1,\"paint\":2000,\"order\":1,\"who\":[\"pomme\"]},{\"id\":\"pond\",\"x\":1,\"y\":1,\"paint\":2000,\"order\":2,\"who\":[\"gustave\"]},{\"id\":\"prairie\",\"x\":1,\"y\":0,\"paint\":1000,\"order\":3,\"who\":[\"flocon\"]}],\"order\":4,\"bank\":3430,\"walked\":0,\"seen\":true,\"day\":{\"key\":\"2026-12-26\",\"phone\":4430,\"finger\":0},\"hints\":{\"spare\":1},\"linked\":true,\"book\":{\"since\":1798239600000,\"counted\":4430},\"finger\":false}" }));
  localStorage.setItem('app-health', JSON.stringify({ status: 'asked', total: 6000, today: 6000 }));
}
