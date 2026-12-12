const $ = id => document.getElementById(id);
const root = document.documentElement;
let grade = "A", dflt = "N";

/* ---------- segmented buttons ---------- */
"ABCDEFG".split("").forEach(g => {
  const b = document.createElement("button");
  b.textContent = g; b.dataset.v = g;
  if (g === grade) b.className = "on";
  $("grade").appendChild(b);
});

function setSeg(id, v) {
  [...$(id).children].forEach(x => x.classList.toggle("on", x.dataset.v === v));
}
function seg(id, cb) {
  $(id).addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    setSeg(id, b.dataset.v);
    cb(b.dataset.v);
  });
}
seg("grade", v => grade = v);
seg("dflt", v => dflt = v);

/* ---------- live values ---------- */
function share() {
  const a = +$("amt").value, i = +$("inc").value;
  return i > 0 ? Math.min(a / i, 1) : 0;
}
function sync() {
  $("empV").textContent = $("emp").value;
  $("rateV").textContent = (+$("rate").value).toFixed(1) + "%";
  $("pi").textContent = Math.round(share() * 100) + "%";
}
["emp", "rate", "amt", "inc"].forEach(i => $(i).addEventListener("input", sync));

/* ---------- example applicants ---------- */
const PRESETS = {
  low:  { age: 38, inc: 85000, home: "MORTGAGE", intent: "HOMEIMPROVEMENT", emp: 10, amt: 8000,  rate: 7.5,  grade: "A", dflt: "N", hist: 12 },
  mid:  { age: 28, inc: 48000, home: "RENT",     intent: "PERSONAL",        emp: 4,  amt: 12000, rate: 12.5, grade: "C", dflt: "N", hist: 5 },
  high: { age: 22, inc: 24000, home: "RENT",     intent: "DEBTCONSOLIDATION", emp: 0, amt: 15000, rate: 20.5, grade: "F", dflt: "Y", hist: 2 }
};
document.querySelector(".presets").addEventListener("click", e => {
  const p = PRESETS[e.target.dataset.p];
  if (!p) return;
  $("age").value = p.age; $("inc").value = p.inc; $("home").value = p.home;
  $("intent").value = p.intent; $("emp").value = p.emp; $("amt").value = p.amt;
  $("rate").value = p.rate; $("hist").value = p.hist;
  grade = p.grade; dflt = p.dflt;
  setSeg("grade", grade); setSeg("dflt", dflt);
  sync();
});

/* ---------- helpers ---------- */
function showErr(msg) {
  const el = $("err");
  el.textContent = msg;
  el.style.display = msg ? "block" : "none";
}
function countUp(to) {
  const el = $("num"), t0 = performance.now(), dur = 1300;
  (function step(t) {
    const k = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
function replay(el, cls) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

/* ---------- call the API (same server, so no CORS needed) ---------- */
$("go").addEventListener("click", async () => {
  const btn = $("go");
  showErr("");
  const body = {
    person_age: +$("age").value,
    person_income: +$("inc").value,
    person_home_ownership: $("home").value,
    person_emp_length: +$("emp").value,
    loan_intent: $("intent").value,
    loan_grade: grade,
    loan_amnt: +$("amt").value,
    loan_int_rate: +$("rate").value,
    loan_percent_income: +share().toFixed(4),
    cb_person_default_on_file: dflt,
    cb_person_cred_hist_length: +$("hist").value
  };

  btn.classList.add("load"); btn.disabled = true;
  try {
    const r = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (!r.ok) {
      const msg = Array.isArray(d.detail)
        ? d.detail.map(x => x.loc.slice(-1) + ": " + x.msg).join("; ")
        : d.detail;
      throw new Error(msg || "Server error " + r.status);
    }
    render(d);
  } catch (e) {
    showErr(e instanceof TypeError
      ? "Cannot reach the server. If it is waking up on Render, wait about 30 seconds and try again."
      : e.message);
  } finally {
    btn.classList.remove("load"); btn.disabled = false;
  }
});

/* ---------- show the result ---------- */
function render(d) {
  const p = d.default_probability, t = d.threshold, high = d.default_prediction === 1;
  const res = $("res");
  res.classList.add("show");

  root.style.setProperty("--c", getComputedStyle(root).getPropertyValue(high ? "--risk" : "--safe"));
  $("fill").style.strokeDasharray = (p * 100) + " 100";

  // cut-off tick on the gauge
  const a = Math.PI * t, cx = 120, cy = 120, tk = $("tick");
  tk.setAttribute("x1", cx - 88 * Math.cos(a));  tk.setAttribute("y1", cy - 88 * Math.sin(a));
  tk.setAttribute("x2", cx - 112 * Math.cos(a)); tk.setAttribute("y2", cy - 112 * Math.sin(a));
  $("tl").setAttribute("x", cx - 128 * Math.cos(a));
  $("tl").setAttribute("y", cy - 128 * Math.sin(a) + 3);

  countUp(p * 100);
  $("verdict").textContent = high ? "High risk" : "Low risk";
  replay($("verdict"), "pop");
  if (high) replay(res, "shake");

  const pc = (p * 100).toFixed(1), tc = (t * 100).toFixed(1);
  $("why").textContent = high
    ? `The chance of default is ${pc}%, above the ${tc}% cut-off. Consider a smaller loan or a higher grade.`
    : `The chance of default is ${pc}%, below the ${tc}% cut-off. This application looks safe.`;

  const chip = document.createElement("i");
  chip.textContent = Math.round(p * 100) + "% " + (high ? "high" : "low");
  chip.style.color = high ? "var(--risk)" : "var(--safe)";
  $("hist2").prepend(chip);
  while ($("hist2").children.length > 6) $("hist2").lastChild.remove();
}

sync();
