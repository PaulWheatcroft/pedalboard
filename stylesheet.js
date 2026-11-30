// Page stylesheet, inlined by the HTML layout.
module.exports = `  body { font-family: system-ui, sans-serif; max-width: 860px; margin: 2rem auto; padding: 0 1rem; color: #222; }
  a { color: #b4451f; } h1 a { text-decoration: none; color: inherit; }
  header.top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .5rem 1.5rem; margin-bottom: 1.5rem; }
  header.top h1 { margin: 0; }
  nav.menu { display: flex; flex-wrap: wrap; gap: .75rem; }
  nav.menu a[aria-current="page"] { font-weight: 700; text-decoration: underline; text-underline-offset: .15em; }
  .scroll { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
  th, td { border-bottom: 1px solid #ddd; padding: .5rem; text-align: left; vertical-align: middle; }
  form.inline { display: inline; }
  fieldset { border: 1px solid #ddd; padding: 1rem; margin: 1rem 0; }
  label { display: block; margin: .4rem 0; } input, textarea, select { font: inherit; padding: .3rem; }
  button { font: inherit; padding: .3rem .8rem; cursor: pointer; }
  .muted { color: #777; } .hint { color: #777; font-size: .9rem; }
  .danger { color: #a00; background: none; border: none; padding: 0; }
  .control-row { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; margin: .35rem 0; }
  .control-row input[name=pname], .control-row input[name=name] { width: 10rem; }
  .control { display: inline-block; margin: .5rem 1rem .5rem 0; text-align: center; vertical-align: top; }
  .control-name { display: block; font-weight: 600; margin-bottom: .2rem; }
  .knob { position: relative; display: inline-flex; flex-direction: column; align-items: center; }
  .knob svg { touch-action: none; cursor: grab; }
  .knob.js svg:active { cursor: grabbing; }
  .knob.js input[type=range] { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .clock { font-variant-numeric: tabular-nums; font-weight: 600; }
  .readout { display: inline-flex; align-items: center; gap: .35rem; white-space: nowrap; }
  fieldset.switch label { display: inline-flex; align-items: center; gap: .3rem; margin-right: .8rem; }
  .actions { white-space: nowrap; }
  .actions a { margin-right: .6rem; }
`;
