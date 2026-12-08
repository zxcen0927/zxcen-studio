const boot = document.querySelector('.studio-boot');
const output = boot.querySelector('.boot-output');
const action = boot.querySelector('.boot-skip');
const mute = boot.querySelector('.boot-mute');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let phase = 'off';
let sound;
let muted = false;

function tone(frequency, duration, volume, delay = 0) {
  if (!sound || muted) return;
  const at = sound.currentTime + delay;
  const oscillator = sound.createOscillator();
  const envelope = sound.createGain();
  oscillator.type = 'square';
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(volume, at);
  envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
  oscillator.connect(envelope).connect(sound.destination);
  oscillator.start(at);
  oscillator.stop(at + duration);
}

mute.addEventListener('click', () => {
  muted = !muted;
  mute.setAttribute('aria-pressed', String(muted));
  mute.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
});

boot.showModal();
boot.addEventListener('cancel', event => event.preventDefault());
action.addEventListener('click', () => {
  if (phase === 'ready') {
    phase = 'entering';
    tone(784,.14,.032);
    document.dispatchEvent(new Event('enter-studio'));
    typeStudioLabels();
    boot.classList.add('boot-out');
    setTimeout(() => { boot.close(); document.dispatchEvent(new Event('studio-visible')); }, reduce ? 0 : 280);
    return;
  }
  if (phase !== 'off') return;
  phase = 'typing';
  action.disabled = true;
  action.textContent = 'BOOTING…';
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (AudioEngine && !muted) {
    sound = new AudioEngine();
    sound.resume().catch(() => {});
  }
  [262,392,523].forEach((frequency,i) => tone(frequency,.11,.035,i*.09));
  const message = 'Booting ZXCEN Studio…\nFilm, audio, and design archives ready.\nWelcome. Come on in.';
  let cursor = 0;
  output.textContent = '';
  function typeNext() {
    const character = message[cursor++];
    output.textContent += character;
    if (character.trim()) tone(230 + (cursor % 5)*45,.034,.017);
    if (cursor < message.length) {
      setTimeout(typeNext, character === '\n' ? 170 : 51);
      return;
    }
    phase = 'ready';
    tone(660,.16,.028);
    action.textContent = 'ENTER STUDIO ↵';
    action.disabled = false;
    action.focus();
  }
  setTimeout(typeNext, 320);
});

function typeStudioLabels() {
  const pointToHeadphones = () => document.dispatchEvent(new Event('show-headphone-arrow'));
  if (reduce) { pointToHeadphones(); return; }
  const regions = [
    ['header .brand'],
    ['.explore-top'],
    ['footer']
  ];
  const queues = regions.map(selectors => selectors.flatMap(selector => {
    const element = document.querySelector(selector);
    if (!element) return [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const entries = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent;
      if (!text.trim()) continue;
      entries.push({node, text, offset: 0});
      node.textContent = '';
    }
    return entries;
  }));
  let tick = 0;
  function step() {
    let audible = false;
    for (const queue of queues) {
      const entry = queue[0];
      if (!entry) continue;
      audible ||= Boolean(entry.text[entry.offset].trim());
      entry.node.textContent = entry.text.slice(0, ++entry.offset);
      if (entry.offset === entry.text.length) {
        queue.shift();
        if (entry.node.parentElement?.closest('.headphone-guide')) pointToHeadphones();
      }
    }
    if (audible && tick++ % 2 === 0) tone(300 + (tick % 5)*31,.026,.013);
    if (queues.some(queue => queue.length)) setTimeout(step, 28);
  }
  setTimeout(step, 280);
}
