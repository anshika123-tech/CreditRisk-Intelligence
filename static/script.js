const $ = id => document.getElementById(id);
const form = $('form'), panel = $('panel');
const TEXT = ['person_home_ownership', 'loan_intent', 'loan_grade', 'cb_person_default_on_file'];

function updateRatio() {
  const income = +form.person_income.value, amount = +form.loan_amnt.value;
  form.loan_percent_income.value = income > 0 ? (amount / income).toFixed(2) : '0';
}
form.addEventListener('input', updateRatio);
updateRatio();

function gauge(p) {
  $('arc').style.strokeDashoffset = 100 - p * 100;
  $('needle').style.transform = `rotate(${p * 180}deg)`;
}

function countUp(target) {
  const start = performance.now();
  (function tick(now) {
    const t = Math.min(Math.max((now - start) / 1100, 0), 1);
    $('pct').textContent = (target * (1 - (1 - t) ** 3) * 100).toFixed(1) + '%';
    if (t < 1) requestAnimationFrame(tick);
  })(start);
}

function stamp(text, note) {
  const el = $('stamp');
  el.textContent = text;
  el.classList.remove('slam');
  void el.offsetWidth; // restarts the animation
  el.classList.add('slam');
  $('note').textContent = note;
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  const body = {};
  new FormData(form).forEach((v, k) => body[k] = TEXT.includes(k) ? v : Number(v));

  $('btn').disabled = true;
  $('btn').textContent = 'Checking…';
  panel.classList.add('loading');

  try {
    const res = await fetch('/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(res.status === 422 ? 'Check that age and credit history are whole numbers.' : `Server error ${res.status}. See the uvicorn terminal.`);
    const d = await res.json();
    const high = d.default_prediction === 1;
    panel.style.setProperty('--tone', high ? 'var(--bad)' : 'var(--good)');
    panel.classList.remove('loading');
    gauge(d.default_probability);
    countUp(d.default_probability);
    $('mark').style.opacity = 1;
    $('mark').style.transform = `rotate(${d.threshold * 180}deg)`;
    stamp(d.Result, `The model flags high risk from ${(d.threshold * 100).toFixed(1)}%, shown by the mark on the dial.`);
  } catch (err) {
    panel.classList.remove('loading');
    panel.style.setProperty('--tone', 'var(--bad)');
    gauge(0);
    $('mark').style.opacity = 0;
    $('pct').textContent = '–';
    stamp('Could not check', err.message);
  } finally {
    $('btn').disabled = false;
    $('btn').textContent = 'Check risk';
  }
});
