// Page stylesheet, inlined by the HTML layout.
// Pico CSS (classless) styles the semantic pages. The rules below keep the
// rust accent, the header, and the knob widgets.
const fs = require('node:fs');
const path = require('node:path');

const pico = fs.readFileSync(path.join(__dirname, 'vendor/pico.classless.min.css'), 'utf8');

const app = `
  :host(:not([data-theme=dark])),:root:not([data-theme=dark]),[data-theme=light] {
    --pico-text-selection-color: rgba(180, 69, 31, 0.25);
    --pico-primary: #b4451f;
    --pico-primary-background: #b4451f;
    --pico-primary-underline: rgba(180, 69, 31, 0.5);
    --pico-primary-hover: #8c3416;
    --pico-primary-hover-background: #9a3c1b;
    --pico-primary-focus: rgba(180, 69, 31, 0.5);
    --pico-primary-inverse: #fff;
  }
  @media only screen and (prefers-color-scheme: dark) {
    :host(:not([data-theme])),:root:not([data-theme]) {
      --pico-text-selection-color: rgba(224, 122, 82, 0.25);
      --pico-primary: #e07a52;
      --pico-primary-background: #b4451f;
      --pico-primary-underline: rgba(224, 122, 82, 0.5);
      --pico-primary-hover: #f0a58a;
      --pico-primary-hover-background: #8c3416;
      --pico-primary-focus: rgba(224, 122, 82, 0.375);
      --pico-primary-inverse: #fff;
    }
  }
  [data-theme=dark] {
    --pico-text-selection-color: rgba(224, 122, 82, 0.25);
    --pico-primary: #e07a52;
    --pico-primary-background: #b4451f;
    --pico-primary-underline: rgba(224, 122, 82, 0.5);
    --pico-primary-hover: #f0a58a;
    --pico-primary-hover-background: #8c3416;
    --pico-primary-focus: rgba(224, 122, 82, 0.375);
    --pico-primary-inverse: #fff;
  }

  @media (min-width: 1024px) {
    body > header, body > main { max-width: 880px; }
  }

  header.top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1.5rem; }
  header.top h1 { margin: 0; font-size: 1.5rem; }
  header.top h1 a { text-decoration: none; color: inherit; }
  nav.menu { flex: 0 0 auto; justify-content: flex-end; gap: .25rem 1rem; }
  nav.menu a[aria-current="page"] { font-weight: 700; }

  .scroll { overflow-x: auto; }
  td { vertical-align: middle; }
  .muted, .hint { color: var(--pico-muted-color); }
  .hint { font-size: .9rem; }

  form.inline { display: inline; }
  form.inline button.danger {
    width: auto; margin: 0; padding: 0; border: 0; background: none; box-shadow: none;
    color: var(--pico-del-color); font-weight: 400; vertical-align: baseline;
  }
  .actions { white-space: nowrap; }
  .actions a { margin-right: .75rem; }

  .control-row { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; margin-bottom: var(--pico-spacing); }
  .control-row :where(input, select, button) { width: auto; margin-bottom: 0; }
  .control-row input[name=pname], .control-row input[name=name] { width: 10rem; }
  .control-row input[name=plabels], .control-row input[name=labels] { width: 16rem; }

  .control { display: inline-block; margin: .5rem 1.25rem .5rem 0; text-align: center; vertical-align: top; }
  .control-name { display: block; font-weight: 600; margin-bottom: .2rem; }
  .knob { position: relative; display: inline-flex; flex-direction: column; align-items: center; }
  .knob svg { touch-action: none; cursor: grab; }
  .knob.js svg:active { cursor: grabbing; }
  .knob.js input[type=range] { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip: rect(0 0 0 0); }
  .readout { display: inline-flex; align-items: center; white-space: nowrap; }
  fieldset.switch { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .8rem; width: auto; }
  fieldset.switch legend { width: 100%; margin-bottom: 0; }
  fieldset.switch label { display: inline-flex; align-items: center; gap: .35rem; width: auto; margin: 0; }

  button.board-toggle { width: auto; margin: 0; padding: .35rem .7rem; white-space: nowrap; }
  button.board-toggle[aria-pressed="false"] {
    --pico-background-color: transparent;
    --pico-border-color: var(--pico-primary);
    --pico-color: var(--pico-primary);
  }

  .board { display: flex; flex-direction: column; gap: 1rem; }
  article.board-card { margin-bottom: 0; }
  article.board-card > header h2 { margin-bottom: 0; font-size: 1.35rem; }
  article.board-card > header h2 a { text-decoration: none; }
  article.board-card > header p { margin: 0; }
  .board-setting h3 { margin-bottom: .25rem; font-size: 1rem; color: var(--pico-muted-color); }
  .board-row {
    display: flex; align-items: center; justify-content: space-between; gap: 1rem;
    padding: .65rem 0; border-bottom: var(--pico-border-width) solid var(--pico-muted-border-color);
  }
  .board-row:last-child { border-bottom: 0; }
  .board-name { font-weight: 600; }
`;

module.exports = `${pico}\n${app}`;
