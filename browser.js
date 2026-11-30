// Browser script for the knobs, inlined by the HTML layout.
module.exports = `function formatPot(v) {
  v = Number(v);
  var from12 = (v + 420) % 720;
  var h = Math.floor(from12 / 60) || 12;
  var m = String(from12 % 60).padStart(2, '0');
  return h + ':' + m;
}
document.querySelectorAll('.knob').forEach(function (knob) {
  var input = knob.querySelector('input');
  var out = knob.querySelector('output');
  var pointer = knob.querySelector('.pointer');
  var svg = knob.querySelector('svg');
  knob.classList.add('js');
  knob.tabIndex = 0;
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  knob.setAttribute('role', 'slider');
  knob.setAttribute('aria-valuemin', '0');
  knob.setAttribute('aria-valuemax', '600');
  knob.setAttribute('aria-label', input.getAttribute('aria-label') || 'Knob');
  function render() {
    var v = Number(input.value);
    pointer.setAttribute('transform', 'rotate(' + (-150 + (v / 600) * 300) + ' 50 50)');
    out.textContent = formatPot(v);
    knob.setAttribute('aria-valuenow', String(v));
    knob.setAttribute('aria-valuetext', formatPot(v));
  }
  function setFromPoint(clientX, clientY) {
    var box = svg.getBoundingClientRect();
    var dx = clientX - (box.left + box.width / 2);
    var dy = clientY - (box.top + box.height / 2);
    var deg = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
    var from7 = (deg - 210 + 360) % 360;
    if (from7 > 300) from7 = from7 > 330 ? 0 : 300;
    input.value = String(Math.round(from7 / 300 * 600));
    render();
  }
  svg.addEventListener('pointerdown', function (e) {
    svg.setPointerCapture(e.pointerId);
    setFromPoint(e.clientX, e.clientY);
    e.preventDefault();
  });
  svg.addEventListener('pointermove', function (e) {
    if (svg.hasPointerCapture(e.pointerId)) setFromPoint(e.clientX, e.clientY);
  });
  knob.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 30 : 5;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') input.value = String(Math.min(600, Number(input.value) + step));
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') input.value = String(Math.max(0, Number(input.value) - step));
    else if (e.key === 'Home') input.value = '0';
    else if (e.key === 'End') input.value = '600';
    else return;
    render();
    e.preventDefault();
  });
  input.addEventListener('input', render);
  render();
});
`;
