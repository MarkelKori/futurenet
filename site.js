"use strict";

const root = document.documentElement;
const hero = document.querySelector(".hero");
const terminal = document.querySelector(".terminal");
const essay = document.querySelector("#essay");
const toc = document.querySelector("#toc");
const languageButton = document.querySelector("#language");
const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
const progress = document.querySelector("#progress");
const ascii = document.querySelector("#ascii");
const sceneCount = document.querySelector("#scene-count");
const sceneButtons = terminal.querySelectorAll("[data-scene-step]");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const frameColumns = 56;
const frameRows = 24;
const framesPerScene = 64;
const robot = [
  "            [---]            ",
  "              |              ",
  "       .------+------.       ",
  "      /###############\\      ",
  "     /##=============##\\     ",
  " .--[##|             |##]--. ",
  " |::[##|  XX     XX  |##]::| ",
  " '--[##|             |##]--' ",
  "     \\##\\   =====   /##/     ",
  "      \\##===========##/      ",
  "       '------.------'       ",
  "         __|_____|__         ",
  "     .--'::[=====]::'--.     ",
  "   .'::::::[=====]::::::'.   ",
  "  /:::::::/       \\:::::::\\  "
];

function getPreference(key) {
  try { return localStorage.getItem("after-signal-" + key); }
  catch { return null; }
}

function savePreference(key, value) {
  try { localStorage.setItem("after-signal-" + key, value); }
  catch { /* Storage is optional on restricted or local pages. */ }
}

let language = getPreference("language") === "en" ? "en" : "ru";
let chapterSections = [];
let chapterLinks = [];
let activeChapter = -1;
let tick = 0;
let halfFrame = false;
let terminalVisible = true;
let scrollFrame = 0;

function selectTheme(choice) {
  root.dataset.theme = choice;
  for (const button of themeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === choice));
  }
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function setLabels(node, text) {
  node.setAttribute("aria-label", text);
  if (node.tagName === "BUTTON") node.title = text;
}

function renderEdition() {
  const copy = editions[language];
  root.lang = language;
  document.title = copy.title;
  document.querySelector('meta[name="description"]').content = copy.tagline;
  for (const node of document.querySelectorAll("[data-copy]")) node.textContent = copy[node.dataset.copy];
  for (const node of document.querySelectorAll("[data-label]")) setLabels(node, copy[node.dataset.label]);
  languageButton.textContent = language === "ru" ? "EN" : "RU";
  languageButton.lang = language === "ru" ? "en" : "ru";
  setLabels(languageButton, language === "ru" ? "Switch to English" : "Переключить на русский");

  const chapters = document.createDocumentFragment();
  const index = document.createDocumentFragment();
  chapterSections = [];
  chapterLinks = [];
  activeChapter = -1;
  copy.chapters.forEach((chapter, indexNumber) => {
    const number = String(indexNumber + 1).padStart(2, "0");
    const section = element("section", "", "chapter");
    section.id = "chapter-" + (indexNumber + 1);
    const heading = element("h2", chapter.name);
    heading.id = section.id + "-title";
    section.setAttribute("aria-labelledby", heading.id);
    const label = element("div", number + " / " + String(copy.chapters.length).padStart(2, "0"), "chapter-number");
    label.setAttribute("aria-hidden", "true");
    section.append(label, heading);
    chapter.paragraphs.forEach((paragraph, index) => {
      section.append(element("p", paragraph));
      if (chapter.quote && index === 1) {
        const quote = element("blockquote");
        quote.append(element("p", chapter.quote));
        section.append(quote);
      }
    });
    if (chapter.relatedLink) {
      const paragraph = element("p");
      const relatedLink = element("a", chapter.relatedLink.label);
      relatedLink.href = chapter.relatedLink.href;
      paragraph.append(relatedLink);
      section.append(paragraph);
    }
    chapters.append(section);
    chapterSections.push(section);
    const item = element("li");
    const link = element("a");
    link.href = "#" + section.id;
    const indexLabel = element("span", number, "index-number");
    indexLabel.setAttribute("aria-hidden", "true");
    const arrow = element("span", "", "index-arrow");
    arrow.setAttribute("aria-hidden", "true");
    link.append(indexLabel, element("span", chapter.name, "index-name"), arrow);
    item.append(link);
    index.append(item);
    chapterLinks.push(link);
  });
  essay.replaceChildren(chapters);
  toc.replaceChildren(index);
  draw();
}

function grid() {
  const cells = Array.from({ length: frameRows }, () => Array(frameColumns).fill(" "));
  return {
    mark(x, y, symbol) {
      const col = Math.round(x);
      const row = Math.round(y);
      if (row >= 0 && row < frameRows && col >= 0 && col < frameColumns) cells[row][col] = symbol;
    },
    toString() { return cells.map(row => row.join("")).join("\n"); }
  };
}

function stamp(frame, rows, left, top) {
  for (const [row, line] of rows.entries()) {
    for (let column = 0; column < line.length; column++) {
      if (line[column] !== " ") frame.mark(left + column, top + row, line[column]);
    }
  }
}

function intelligence(frame, time) {
  const shades = ".,:;=+*#%@";
  const tilt = .22 + Math.sin(time) * .18;
  const centerX = (frameColumns - 1) / 2;
  const centerY = (frameRows - 1) / 2;
  // Courier New's glyph advance is .6em, and the terminal rows are .94em tall.
  const cellAspect = .6 / .94;
  const radiusY = 10.5;
  const radiusX = radiusY / cellAspect;
  for (let latitude = 0; latitude <= 16; latitude++) {
    const phi = latitude * Math.PI / 16;
    for (let longitude = 0; longitude < 40; longitude++) {
      const theta = longitude * Math.PI / 20 + time;
      const x = Math.cos(theta) * Math.sin(phi);
      const y = Math.cos(phi);
      const z = Math.sin(theta) * Math.sin(phi);
      const depth = z * Math.cos(tilt) + y * Math.sin(tilt);
      if (depth < -.035) continue;
      const vertical = y * Math.cos(tilt) - z * Math.sin(tilt);
      const brightness = Math.max(0, Math.min(9, Math.round(3 + 4 * depth - 2 * x + vertical)));
      frame.mark(centerX + x * radiusX, centerY + vertical * radiusY, shades[brightness]);
    }
  }

  const orbitTilt = -.24;
  const cosTilt = Math.cos(orbitTilt);
  const sinTilt = Math.sin(orbitTilt);
  function markOrbit(angle, symbol) {
    const along = 24 * cellAspect * Math.cos(angle);
    const across = 5.4 * Math.sin(angle);
    const x = (along * cosTilt - across * sinTilt) / cellAspect;
    const y = along * sinTilt + across * cosTilt;
    if (across < 0 && Math.hypot(x / radiusX, y / radiusY) < 1) return;
    frame.mark(centerX + x, centerY + y, symbol);
  }
  for (let step = 0; step < 144; step++) {
    markOrbit(step * Math.PI / 72, ".");
  }
  markOrbit(time, "@");
}

function robotics(frame, time) {
  const blink = Math.sin(time * 2) > .96;
  const drift = Math.round(Math.sin(time * 1.3));
  robot.forEach((line, row) => {
    [...line].forEach((symbol, column) => {
      if (symbol === " ") return;
      const eye = blink ? "-" : row === 6 && Math.sin(time) > 0 ? "@" : "0";
      frame.mark(13 + column + drift, 4 + row, symbol === "X" ? eye : symbol);
    });
  });
  for (let line = 0; line < 3; line++) {
    const point = (tick + line * 5) % 8;
    frame.mark(6 + point, 7 + line * 4, line === 1 ? "+" : ".");
    frame.mark(48 - point, 7 + line * 4, line === 1 ? "+" : ".");
  }
}

function democracy(frame, time) {
  for (let ring = 1; ring <= 3; ring++) {
    const seats = 8 + ring * 4;
    for (let seat = 0; seat <= seats; seat++) {
      const angle = Math.PI * seat / seats;
      const x = Math.cos(angle) * (7 + ring * 6);
      const y = Math.sin(angle) * (2 + ring * 4.5);
      const lit = (seat + Math.floor(time * 3)) % 7 === ring;
      frame.mark(27 + x, 4 + y, lit ? "@" : "o");
      frame.mark(27 + x, 5 + y, lit ? "A" : "+");
    }
  }
  for (let col = 22; col <= 32; col++) frame.mark(col, 3, "=");
  frame.mark(27, 1, "*");
}

const sunsetStars = [
  [5, 2], [12, 4], [19, 1], [27, 3], [34, 1], [41, 4], [49, 2], [54, 6],
  [3, 7], [9, 9], [15, 6], [21, 4], [39, 7], [45, 6], [49, 9],
  [6, 12], [12, 13], [14, 10], [16, 14], [40, 11], [44, 13], [52, 12]
];

function future(frame, time) {
  const shades = " .:;+*#%@";
  const horizon = 16;
  const sunY = horizon - 5.5;
  for (let col = 0; col < frameColumns; col++) {
    frame.mark(col, horizon, "-");
  }
  for (let row = 5; row < horizon; row++) {
    for (let col = 15; col < 41; col++) {
      const distance = Math.hypot((col - 27) * .53, row - sunY);
      if (distance < 6.1) frame.mark(col, row, shades[(row + Math.floor(time * 2)) % 8 + 1]);
    }
  }
  for (let row = 17; row < frameRows; row++) {
    for (let lane = -4; lane <= 4; lane++) frame.mark(27 + lane * (row - 14), row, ".");
    const runningLine = 17 + Math.floor(time * 4) % 7;
    if (row === runningLine) {
      for (let col = 27 - (row - 16) * 3; col <= 27 + (row - 16) * 3; col++) frame.mark(col, row, "_");
    }
  }
  const twinkle = Math.floor(time * 5);
  sunsetStars.forEach(([col, row], star) => {
    frame.mark(col, row, (star * 7 + twinkle) % 19 < 3 ? "+" : ".");
  });
}

const spacecraft = [
  "                   _________",
  "                  /_______ /|",
  " +---------+     +--------+ |     +---------+",
  " |#|#|#|#|#|=====| [====] | +=====|#|#|#|#|#|",
  " |+-+-+-+-+|     |  ::::  |/      |+-+-+-+-+|",
  " |#|#|#|#|#|     +--------+       |#|#|#|#|#|",
  " +---------+         | |          +---------+",
  "                    /   \\"
];

function satellite(frame, time) {
  const drift = Math.floor(time * 3);
  for (let star = 0; star < 34; star++) {
    const x = (star * 23 + frameColumns - drift) % frameColumns;
    const y = (star * 11 + 2) % 19;
    const twinkle = y < 10 && (star + drift) % 9 === 0;
    frame.mark(x, y, twinkle ? "+" : ".");
  }
  for (let col = 0; col < frameColumns; col++) {
    const x = (col - 42) / 35;
    const horizon = 17 + x * x * 6;
    frame.mark(col, horizon, col % 4 === 0 ? ":" : ".");
    if ((col + drift) % 4 < 2) frame.mark(col, horizon + 2 + Math.sin(col * .33), "~");
    if ((col + drift) % 7 < 2) frame.mark(col, horizon + 4, ":");
  }
  const left = 1 + time * 1.35;
  const top = 5 + Math.sin(time * 1.15) * 1.6;
  stamp(frame, spacecraft, left, top);
  if (Math.floor(time * 4) % 3 === 0) frame.mark(left + 24, top + 4, "*");
}

const cameraMount = [
  "[#]",
  "[#]================+",
  "[#]----------------+",
  "                   |"
];

const cameraLens = [
  " .-------.",
  "/  .---.  \\",
  "| / .-. \\ |",
  "| |(@@@)| |",
  "| \\ '-' / |",
  "\\         /",
  " '-------'"
];

const cameraFacingRight = [
  "   ___________",
  "  /___________",
  " /            ",
  "|====*========",
  "|             ",
  " \\____________",
  "              "
].map((body, row) => body + cameraLens[row].padEnd(11));
function surveillance(frame, time) {
  for (let row = 2; row < 22; row++) {
    frame.mark(14, row, "|");
    if (row % 4 === 2) {
      for (let col = 1; col < 14; col++) frame.mark(col, row, "-");
      frame.mark(14, row, "+");
    } else {
      frame.mark(row % 8 < 4 ? 5 : 9, row, "|");
    }
  }
  const pan = Math.sin(time * 1.32);
  for (let row = 15; row < 23; row++) {
    const distance = row - 14;
    const center = 39 + pan * distance * .8;
    const spread = distance * .63;
    frame.mark(center - spread, row, distance % 2 ? "." : ":");
    frame.mark(center + spread, row, distance % 2 ? "." : ":");
    if ((row + Math.floor(time * 8)) % 4 === 0) {
      for (let step = -2; step <= 2; step++) frame.mark(center + step * spread / 2, row, ".");
    }
  }
  stamp(frame, cameraMount, 13, 4);
  stamp(frame, cameraFacingRight, 20, 8);
  const blinkFrame = Math.floor((time % 2.6 - 1.19) / .0525);
  if (blinkFrame >= 0 && blinkFrame < 5) {
    const coveredRows = Math.min(blinkFrame + 1, 5 - blinkFrame);
    for (let row = 0; row < 5; row++) {
      if (row >= coveredRows && row < 5 - coveredRows) continue;
      for (let col = 0; col < 9; col++) {
        const lid = coveredRows === 3 && row === 2 && col > 0 && col < 8 ? "-" : " ";
        frame.mark(35 + col, 9 + row, lid);
      }
    }
  }
}

const fireTongues = [
  ["  .", "  )", " /(", "(  )"],
  ["  ^", " /.", " )\\", "(  )"],
  [" .", " (", " /)", "(  )"],
  ["   .", "   (", "  /)", " ( )"]
];

const deerBody = [
  "               \\ /\\ /",
  "                Y  Y",
  "                \\_/__",
  "                /___/",
  "  \\_.----------/ /",
  "    \\___________/"
];

const deerSteps = [
  ["    /        \\", " __/          \\__"],
  ["     \\       /", "      \\_   _/"],
  ["      \\     /", "     _/    /_"],
  ["     |       \\", "     |__      \\_"]
];

function wildfire(frame, time) {
  const phase = Math.floor(time * 9);
  for (let ember = 0; ember < 37; ember++) {
    const x = (ember * 19 + (ember % 5) ** 2 * 3 + Math.floor(phase / 3)) % frameColumns;
    const y = 16 - (ember * 5 + Math.floor(phase / 2)) % 14;
    frame.mark(x, y, (ember + phase) % 6 === 0 ? "*" : ".");
  }
  for (let cell = 0; cell < frameColumns; cell += 4) {
    const tongue = fireTongues[(cell / 4 + Math.floor(cell / 7) + Math.floor(phase / 2)) % fireTongues.length];
    const height = Math.floor(2 + Math.sin(cell * .34 + time * 2.8) * 1.8);
    stamp(frame, tongue, cell, 16 + height);
    frame.mark(cell + 2, 22, phase % 2 ? "^" : "~");
    frame.mark(cell, 23, "_");
  }
  const stride = Math.floor(time * 10) % deerSteps.length;
  const left = (27 + time * 16) % (frameColumns + 23) - 23;
  const top = stride === 0 ? 10 : 11;
  // Keep the running silhouette legible where it passes in front of flames.
  for (const [row, line] of [...deerBody, ...deerSteps[stride]].entries()) {
    for (let column = 0; column < line.length; column++) {
      frame.mark(left + column, top + row, line[column]);
    }
  }
}

const scenes = [intelligence, robotics, democracy, future, satellite, surveillance, wildfire];

function draw(subframe = 0) {
  const scene = Math.floor(tick / framesPerScene) % scenes.length;
  const time = (tick % framesPerScene + subframe) * .105;
  const frame = grid();
  scenes[scene](frame, time);
  ascii.textContent = frame.toString();
  sceneCount.textContent = String(scene + 1).padStart(2, "0") + "/" + String(scenes.length).padStart(2, "0");
}

for (const button of sceneButtons) {
  button.addEventListener("click", () => {
    const current = Math.floor(tick / framesPerScene);
    const next = (current + Number(button.dataset.sceneStep) + scenes.length) % scenes.length;
    tick = next * framesPerScene;
    halfFrame = false;
    draw();
  });
}

function syncScroll() {
  scrollFrame = 0;
  const distance = Math.max(190, hero.offsetHeight * .75);
  const fade = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, (scrollY - 12) / distance));
  hero.style.setProperty("--cover-opacity", String(1 - fade * fade * (3 - 2 * fade)));
  const scrollable = root.scrollHeight - innerHeight;
  progress.style.transform = "scaleX(" + (scrollable > 0 ? Math.min(1, Math.max(0, scrollY / scrollable)) : 0) + ")";
  const current = chapterSections.findLastIndex(section => section.getBoundingClientRect().top < 150);
  if (current === activeChapter) return;
  chapterLinks[activeChapter]?.removeAttribute("aria-current");
  chapterLinks[current]?.setAttribute("aria-current", "location");
  activeChapter = current;
}

function queueScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(syncScroll);
}

const storedTheme = getPreference("theme");
selectTheme(themeButtons.some(button => button.dataset.themeChoice === storedTheme) ? storedTheme : "phosphor");
renderEdition();
queueScroll();

for (const button of themeButtons) {
  button.addEventListener("click", () => {
    selectTheme(button.dataset.themeChoice);
    savePreference("theme", button.dataset.themeChoice);
  });
}
languageButton.addEventListener("click", () => {
  const readingChapter = chapterSections.findLastIndex(section => section.getBoundingClientRect().top < 150);
  const previousTop = chapterSections[readingChapter]?.getBoundingClientRect().top;
  language = language === "ru" ? "en" : "ru";
  savePreference("language", language);
  renderEdition();
  if (readingChapter >= 0) {
    const chapter = chapterSections[readingChapter];
    const offset = Math.max(previousTop, 138 - chapter.offsetHeight);
    scrollBy({ top: chapter.getBoundingClientRect().top - offset, behavior: "instant" });
  }
  queueScroll();
});
reducedMotion.addEventListener("change", queueScroll);
new IntersectionObserver(([entry]) => { terminalVisible = entry.isIntersecting; }).observe(terminal);
addEventListener("scroll", queueScroll, { passive: true });
addEventListener("resize", queueScroll);
addEventListener("load", queueScroll);
setInterval(() => {
  if (!reducedMotion.matches && terminalVisible && !document.hidden) {
    halfFrame = !halfFrame;
    if (halfFrame) {
      if (scenes[Math.floor(tick / framesPerScene)] === surveillance) draw(.5);
      return;
    }
    tick = (tick + 1) % (framesPerScene * scenes.length);
    draw();
  }
}, 55);
if (/^#chapter-[1-4]$/.test(location.hash)) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}
