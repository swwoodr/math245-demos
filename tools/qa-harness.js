/*
 * MATH 245 applet stress test.
 *
 * Exercises every control on an applet and reports anything that breaks:
 *   - JavaScript errors, unhandled promise rejections, console.error calls
 *   - KaTeX render errors and math left as raw LaTeX text ($\frac…, ^{…})
 *   - "NaN", "undefined", "Infinity", or "[object Object]" appearing on the page
 *   - pages with no Plotly plot
 *   - pages that scroll sideways at phone width (390 px)
 *
 * It moves every slider to its min, max, and original value; picks every <select> option;
 * toggles every checkbox; clicks every radio button and button (buttons twice, so toggles like
 * Play/Pause end where they started); types edge values into number/text inputs; then tries
 * 8 random combinations of all sliders.
 *
 * HOW TO RUN
 *   1. Serve the site:   python3 -m http.server 4245 --directory public
 *   2. Open http://localhost:4245/ (the landing page — same origin is required).
 *   3. Paste this whole file into the browser console (or run it with a browser tool).
 *   4. Start a run (it works in the background and returns immediately):
 *        qaStart(['my-new-applet'])      // one or more slugs (folder names under public/)
 *        qaStart()                       // every applet linked from the landing page
 *   5. Check progress / results:
 *        qaStatus()   → { done, finished, pending, issues: { slug: [...] or 'clean' } }
 *
 * A clean applet reports 'clean'. Each issue names the action that triggered it, e.g.
 *   "slider k-s=0 → bad text: Period: NaN s".
 *
 * Notes
 *   - Runs pages in hidden iframes, 3 at a time. If the browser tab is hidden or in the
 *     background, timers are throttled and a run takes much longer; keep the tab visible.
 *   - It loads files with cache:'reload', so it always tests the current file on disk.
 */
(function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // Injected at the top of each page: capture errors, and keep requestAnimationFrame-based
  // updates running even when the iframe is offscreen.
  const INJECT = slug => `<base href="/${slug}/"><script>
window.__errs = [];
addEventListener('error', e => __errs.push('ERROR ' + e.message + (e.lineno ? ' (line ' + e.lineno + ')' : '')));
addEventListener('unhandledrejection', e => __errs.push('REJECTION ' + e.reason));
(function(){ const ce = console.error; console.error = function(...a){ __errs.push('console.error ' + a.map(String).join(' ').slice(0,200)); ce.apply(console, a); }; })();
window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 16);
window.cancelAnimationFrame = id => clearTimeout(id);
<\/script>`;

  function scan(d, w, label, out) {
    for (const e of w.__errs.splice(0)) out.push(`${label} → ${e}`);
    const ke = d.querySelectorAll('.katex-error');
    if (ke.length) out.push(`${label} → KaTeX error: ${ke[0].textContent.slice(0, 80)}`);
    const txt = d.body.innerText;
    const bad = txt.match(/.{0,40}(\bNaN\b|\bundefined\b|\[object Object\]|-?\bInfinity\b).{0,25}/g);
    if (bad) out.push(`${label} → bad text: ${[...new Set(bad)].slice(0, 3).join(' ‖ ')}`);
    const raw = txt.match(/.{0,20}(\$\\[a-z]+|\\frac|\\dot|\\mathbf|\\lambda|\^\{).{0,20}/g);
    if (raw) out.push(`${label} → unrendered math: ${[...new Set(raw)].slice(0, 2).join(' ‖ ')}`);
  }

  async function qaApplet(slug) {
    const out = [];
    const res = await fetch(`/${slug}/`, {cache: 'reload'});
    if (!res.ok) return [`page not found: /${slug}/ (HTTP ${res.status})`];
    const html = await res.text();
    const f = document.createElement('iframe');
    f.style.cssText = 'width:1280px;height:1000px;position:fixed;left:-5000px;top:0';
    f.srcdoc = html.replace(/<head>/i, '<head>' + INJECT(slug));
    document.body.appendChild(f);
    await new Promise(r => (f.onload = r));
    await sleep(3000);
    const w = f.contentWindow, d = f.contentDocument;
    scan(d, w, 'initial load', out);
    if (!d.querySelectorAll('.js-plotly-plot').length) out.push('initial load → no Plotly plots rendered');

    const fire = (el, types) => types.forEach(t => el.dispatchEvent(new Event(t, {bubbles: true})));
    const settle = () => sleep(350);

    for (const el of d.querySelectorAll('input[type=range]')) {
      if (el.disabled) continue;
      const orig = el.value;
      for (const v of [el.min, el.max, orig]) {
        el.value = v; fire(el, ['input', 'change']); await settle(); scan(d, w, `slider ${el.id}=${v}`, out);
      }
    }
    for (const el of d.querySelectorAll('select')) {
      const orig = el.value;
      for (const o of [...el.options]) {
        el.value = o.value; fire(el, ['change']); await settle(); scan(d, w, `select ${el.id}=${o.value}`, out);
      }
      el.value = orig; fire(el, ['change']); await settle();
    }
    for (const el of d.querySelectorAll('input[type=checkbox]')) {
      el.click(); await settle(); scan(d, w, `checkbox ${el.id}=${el.checked}`, out);
      el.click(); await settle(); scan(d, w, `checkbox ${el.id}=${el.checked}`, out);
    }
    for (const el of d.querySelectorAll('input[type=radio]')) {
      el.click(); await settle(); scan(d, w, `radio ${el.name}=${el.value}`, out);
    }
    for (const el of d.querySelectorAll('button')) {
      const label = (el.id || el.textContent.trim()).slice(0, 25);
      el.click(); await settle(); scan(d, w, `button ${label}`, out);
      el.click(); await settle(); scan(d, w, `button ${label} (2nd)`, out);
    }
    for (const el of d.querySelectorAll('input[type=number], input[type=text], input:not([type])')) {
      const orig = el.value;
      for (const v of ['0', '-5', '1000000', '', 'abc']) {
        el.value = v; fire(el, ['input', 'change']); await settle(); scan(d, w, `input ${el.id}="${v}"`, out);
      }
      el.value = orig; fire(el, ['input', 'change']); await settle();
    }
    const sliders = [...d.querySelectorAll('input[type=range]')].filter(el => !el.disabled);
    for (let k = 0; k < 8; k++) {
      const combo = [];
      for (const el of sliders) {
        const mn = +el.min, mx = +el.max, st = el.step === 'any' ? 0 : +el.step || 0;
        let v = mn + Math.random() * (mx - mn);
        if (st) v = mn + Math.round((v - mn) / st) * st;
        el.value = v; combo.push(`${el.id}=${(+el.value).toPrecision(3)}`); fire(el, ['input']);
      }
      await sleep(500); scan(d, w, `random combo [${combo.join(' ')}]`, out);
    }

    // Phone width: the page itself must not scroll sideways (plots, tables, and wide
    // equations may scroll inside their own boxes).
    f.style.width = '390px';
    await sleep(1800);
    const sw = d.documentElement.scrollWidth;
    if (sw > 392) {
      const wide = [...d.querySelectorAll('body *')]
        .filter(e => e.getBoundingClientRect().right > 395 && !e.closest('.js-plotly-plot, .katex-display, .katex-mathml, table, .demo-eq'))
        .map(e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '')))
        .slice(0, 6);
      out.push(`phone width → page is ${sw}px wide (should be ≤ 390): ${[...new Set(wide)].join(', ')}`);
    }
    f.remove();
    return out;
  }

  window.qaStart = function (slugs, workers = 3) {
    const list = slugs && slugs.length ? slugs
      : [...document.querySelectorAll('.app-card')].map(a => a.getAttribute('href').replace(/\//g, ''));
    window.__qa = {slugs: list, results: {}, done: false};
    const queue = list.slice();
    const run = async () => {
      while (queue.length) {
        const s = queue.shift();
        try { window.__qa.results[s] = await qaApplet(s); }
        catch (e) { window.__qa.results[s] = ['HARNESS FAILED: ' + e.message]; }
      }
    };
    Promise.all(Array.from({length: Math.min(workers, list.length)}, run)).then(() => { window.__qa.done = true; });
    return `QA started on ${list.length} applet(s). Call qaStatus() to check progress.`;
  };

  window.qaStatus = function () {
    const q = window.__qa;
    if (!q) return 'No run started. Call qaStart([...slugs]).';
    return {
      done: q.done,
      finished: Object.keys(q.results).length + ' / ' + q.slugs.length,
      pending: q.slugs.filter(s => !q.results[s]),
      issues: Object.fromEntries(Object.entries(q.results).map(([k, v]) => [k, v.length ? v : 'clean'])),
    };
  };

  return 'QA harness loaded: qaStart([...slugs]) then qaStatus()';
})();
