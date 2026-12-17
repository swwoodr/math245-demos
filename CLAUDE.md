# MATH 245 Interactive Demos — guide for adding applets

This repo is a collection of interactive teaching applets ("demos") for MATH 245, an undergraduate
course in ordinary differential equations (with linear algebra for systems). Students open them in a
browser during and after class. The site is live at <https://math245-demos.vercel.app>.

**The job is adding new applets to this existing site, not rebuilding it.** Each applet is one
self-contained HTML page in its own folder, plus one card on the landing page. Match the existing
applets exactly in structure, look, and quality bar.

## Hard rules

1. **No build step, no npm, no frameworks.** Every page is plain HTML + CSS + vanilla JavaScript.
   `vercel.json` serves `public/` as static files with no install or build.
2. **Only these external libraries, at these exact versions** (copy the `<head>` from
   `templates/applet-template.html`):
   - KaTeX **0.16.11** from `cdn.jsdelivr.net` (CSS, `katex.min.js`, `auto-render.min.js`, both scripts `defer`)
   - Plotly **2.35.2** from `cdn.plot.ly`
   - Fonts come from `style.css`; add nothing else (no other CDNs, no analytics, no fetches to other sites).
3. **One folder per applet:** `public/<slug>/index.html`. The slug is lowercase-with-hyphens and becomes
   the URL (`/slug/`). Never rename an existing slug — students bookmark them.
4. **Don't edit other applets or change existing rules in `public/style.css`.** Page-specific CSS goes in a
   `<style>` block in your own page. If a genuinely shared style is needed, *add* a new class to
   `style.css` without altering existing ones, and mention it in the PR.
5. **No semester, year, or term-specific text** anywhere ("Fall 2026", "this semester", dates). The site
   must not need updating each term.
6. **Every number shown to students must be correct.** Verify against hand calculations, textbook values,
   or an independent numerical check before calling an applet done (see "Correctness" below). Several real
   bugs in this project were invisible to automated tests and only caught by checking the math.
7. **No defective matrices.** The course does not cover matrices with a repeated eigenvalue and only one
   eigenvector (generalized eigenvectors, t·e^{λt}v solutions, "degenerate/improper nodes"). Don't add
   presets, explanations, formulas, or practice problems for them. If free sliders can land on one,
   just state that it has one eigenvector line (see `linear-systems`). This is about matrices only:
   repeated roots of a second-order ODE (t·e^{rt}) are in the course.

## Repo layout

```
public/
  index.html               landing page: card grid in sections (edit only to add your card)
  style.css                shared design system for every page
  <slug>/index.html        one applet each (39 exist)
templates/
  applet-template.html     working starter applet — copy this
tools/
  qa-harness.js            automated stress test for applets (see Testing)
vercel.json                static hosting config (do not change)
README.md                  short human overview
CLAUDE.md                  this file
```

## Run locally

```bash
python3 -m http.server 4245 --directory public
```

Open <http://localhost:4245>. Always serve over HTTP — opening files with `file://` breaks the
root-relative links (`/slug/`). Python's server lets the browser cache files, so hard-reload
(Cmd-Shift-R) after editing CSS. For Claude Code's preview browser, a `.claude/launch.json` entry like
this works (`.claude/` is gitignored, so create it locally):

```json
{ "version": "0.0.1",
  "configurations": [ { "name": "math245-demos", "runtimeExecutable": "python3",
    "runtimeArgs": ["-m", "http.server", "4245", "--directory", "public"], "port": 4245 } ] }
```

## Adding an applet: the workflow

1. **Pick the topic and slug.** Check the course map below so it fills a real gap and doesn't duplicate an
   existing applet (read the existing one if the topic is close).
2. **Copy the template:** `templates/applet-template.html` → `public/<slug>/index.html`. It is a complete
   working applet; replace the TODO parts and the y′ = ay + b content.
3. **Build the applet** following the conventions below. Prefer exact solutions where they exist; otherwise
   RK4 with a small step (or a reference solution to compare against).
4. **Add the card** to `public/index.html` in the right section and position (see "Landing page").
5. **Test** — run the QA harness, verify the math, check phone width, and look at it (see "Testing").
6. **Open a pull request** (see "Git and deployment").

## Page anatomy (match exactly)

```
<head>  KaTeX 0.16.11 + auto-render (defer, with $ delimiters) + Plotly 2.35.2 + ../style.css + optional <style>
<body>
  div.demo-wrap
    a.back-link href="/"          "← All Demos"
    h1                            same text as <title>
    p.demo-eq                     the governing equation in $…$ (KaTeX)
    div.demo-layout               two columns on desktop, stacks on phones
      div.controls                left sidebar
        div.ctrl-section          small uppercase heading ("Parameters", "Initial Condition", "Display")
        div.ctrl-row              one control
          div.ctrl-label          label text + span.ctrl-val (live value, gold monospace)
          input[type=range]
        label.radio-option        wraps checkboxes and radio buttons
        select                    presets / scenarios (plain-text options)
        button.btn                actions ("Set ω = ωₙ", "▶ Play")
      div.plot-panel              right column, vertical stack
        div.plot-box              wraps each Plotly div (give the inner div an explicit height)
        div.two-plots             two plot-boxes side by side; stacks below 860px
        div.metrics-row.cols-2|3|4  > div.metric > div.metric-label + div.metric-value(.plain|.good)
        div.plot-box (info box)   formulas, Jacobians, worked algebra (KaTeX)
        div.expander              collapsible explanation: .expander-head (onclick toggleExp) + .expander-body.hidden
```

Conventions inside that skeleton:

- **Presets.** Most applets start with a `<select>` of named scenarios plus a one-sentence description
  under it. Any manual slider change switches the select to "Custom" (`onParam()` in the template).
- **Slider labels** show the live value in `span.ctrl-val` with sensible decimals (`toFixed(2)` for a
  0.05 step, integers for integer steps).
- **Exact special values.** A slider can't land exactly on a special value (critical damping
  c = 2√(mk), resonance ω = ωₙ). Use `step="any"` and add a button that sets the exact value.
- **The expander** explains the math in a few short paragraphs, using the course's notation, and may link
  related applets with root-relative links (`<a href="/char-roots/">`).
- **Animations** (if any) use `requestAnimationFrame` with Play/Pause/Restart buttons; guard against
  starting two loops at once (see `simple-pendulum`).
- Keep the visual design consistent: dark navy glass panels, gold for live values and highlights, blue as
  the primary data color. Don't introduce new fonts or a light theme.

## JavaScript conventions

- Structure: helper functions → `build()` (read controls → compute → `Plotly.react` → metrics →
  formulas) → debounce → init. See the template.
- **Initialize with `window.addEventListener('load', …)`**, never an inline `build()` call — KaTeX loads
  with `defer`, so `katex` isn't defined until load.
- **Debounce slider input** with `setTimeout` (`schedule()` in the template), ~60–120 ms.
- Use `Plotly.react` (not `newPlot`) for updates. Shared config (copy from the template):
  `CFG = {displayModeBar:false, responsive:true}`, `BASE` (transparent paper,
  `plot_bgcolor:'rgba(16,32,56,0.6)'`, font `#D2E0EE`), `AX` (grid `#1A304D`, zero line `#2A4060`).
- **Never give Plotly `Infinity` or `NaN`** — map them to `null` so the point is skipped. When a curve is
  genuinely unbounded (resonance peak, finite-time blow-up), cap the axis range explicitly.
- Phase planes and the complex plane need `scaleanchor:'x', scaleratio:1` on the y-axis so circles look round.
- **Click-to-place on a plot:** use a native `click` listener and convert pixels with Plotly's axis
  objects, including the axis offset:
  `xa.p2d(evt.clientX - rect.left - xa._offset)` (see `linear-systems` or `complex-plane`). Set
  `hovermode:false, dragmode:false` and `fixedrange:true` on both axes so Plotly doesn't eat the click.
- Trace color language used across the site: blue `#4d9fff` main solution; gold `#f0a500` current
  point/highlight; green `#34d399` / `#27A96C` exact or stable; rose `#f46f7b` unstable or second item;
  orange `#fa8431`, purple `#9b72e8`, cyan `#2dd4ef` for additional series; `#89A4BC` dotted reference lines.
  Stability colors: green = stable, rose/red = unstable, gold = neutral or inconclusive.

## Math rendering (KaTeX) — the rules that caused real bugs

- Static math in the HTML: write `$…$` or `$$…$$`; the auto-render call in `<head>` renders it on load.
- Math created at runtime: use `katex.renderToString(tex, {throwOnError:false, displayMode:…})`, **or**
  `renderMathInElement(el, {delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}]})`.
  **Calling `renderMathInElement` without the delimiters option leaves `$…$` as raw text** — KaTeX's
  defaults don't include single `$`.
- **KaTeX never renders inside** `<option>` text, button labels, Plotly titles/legend names/annotations,
  or anything set with `textContent`. Use plain text and Unicode there: `e^(2t)`, `ω₀`, `λ₁`, `x′`, `±`,
  `√(mk)`. Never `e^{2t}` or `\omega` in those places.
- **Format numbers like a textbook** when building formulas (the template's `num`, `expT`, and
  `joinTerms` helpers do this):
  - no double signs: `s + 1`, never `s - -1`; `y'' - 2y'`, never `+ -2y'`
  - drop unit coefficients and zero terms: `e^{t}`, `e^{-t}`, `y`, not `e^{1t}`, `e^{-1t}`, `1y`, `+ 0`
  - drop `e^{0t}`
  - strip float noise: `0.49`, not `0.48999999999999994` (`parseFloat(x.toFixed(4))`)

## Correctness: numerics and logic (lessons from bugs we actually fixed)

- **Prefer closed forms** when the ODE has one (linear first-order, constant-coefficient second-order,
  linear systems). Use RK4 for nonlinear problems, and when you show a numerical method, compare it to a
  reference solution (RK4 with a tiny step) or the exact answer.
- **Discontinuities** (switching forcing on/off, rocket burnout, impulses): integrate in pieces that
  stop exactly at each switch time, and evaluate each piece with its own right-hand side. Evaluating the
  thrust-on formula at t = t_b with thrust already off made Improved Euler look worse than Euler.
- **Impulses** δ(t − t₀): apply as an exact jump y′ → y′ + F at t₀ (see `heaviside`), not a tall rectangle.
- **Root finding on a grid:** sign changes miss tangent (double) roots like (P − 2)², and a grid point
  landing exactly on a root can create a phantom root next to it. See `findEquilibria` in `phase-line`.
- **Multiplicity logic** (modification rule, repeated eigenvalues): test the textbook cases explicitly.
  A complex-conjugate pair α ± βi counts *once* (× t), a repeated real root twice (× t²).
- **Classification edge cases:** repeated eigenvalues (handle without teaching the defective case; rule 7), zero eigenvalues,
  centers (non-hyperbolic: linearization is inconclusive), and poles on the imaginary axis (simple =
  marginal, double = unstable).
- **Guard degenerate inputs** so the page shows a message instead of NaN: division by zero, a ≥ b
  intervals, empty tanks, thrust below weight, Simpson's rule with n < 2.
- Physical units: label sliders and metrics with units, and keep them dimensionally consistent.

## Practice applets (problem generators)

Besides demos, the site has practice applets: the student picks the properties of a problem, gets a
problem with clean numbers, and reveals a worked solution one step at a time. Eight exist (`practice-systems` plus
seven newer ones). For a new problem type, copy one of the newer pages (e.g. `practice-homogeneous`): its
script has a "Shared practice-applet framework" section (exact fractions, `joinTerms`, seeded RNG, URL options,
step reveal, RK4) that is identical in every newer practice page, followed by the page-specific part, which
defines `OPTS`, `genProblem`, `problemTag`, `statementHTML`, `buildSteps`, `drawFinal`, `verify`, and `checkText`.

- **Build each problem backward from its answer** so the numbers are clean: choose the roots,
  eigenvalues, or constants first, then construct the problem (e.g. A = PDP⁻¹ with integer P and
  det P = ±1; choose integer c₁, c₂ and set x(0) from them). Never generate a random problem and solve it.
- **Seeded problems:** a seeded RNG (`mulberry32` + `hashStr` in `practice-systems`) makes the problem
  number plus options in the URL (`?type=…&level=…&ic=…&p=4817`) always reproduce the same problem, so it
  can go on a slide or be sent to an instructor.
- **Step-by-step reveal** ("Show next step" / "Show all steps" / "Hide solution"), using the course's
  method and notation, with notes on answers that can legitimately differ (eigenvector multiples, etc.).
- **Verify every generated problem:** the page checks its displayed solution against RK4, and before
  merging, run a script over thousands of seeds for every option (exact algebraic checks plus the
  numerical check) and a scan of the rendered TeX for formatting slips.
- Keep plots hidden until the last step so they don't give the answer away. The QA harness will
  then report "no Plotly plots rendered" on initial load; that one flag is expected for practice applets.

## Landing page (`public/index.html`)

Sections, in page order (add your card to the right one):

| Section | Holds | Card tag (topic) |
|---|---|---|
| Foundations | prerequisite math: calculus, complex numbers, linear algebra | Calculus, Complex, Linear Algebra |
| Block I | first-order ODEs and numerical methods | 1st-Order, Numerical |
| Block II | second-order linear ODEs | 2nd-Order |
| Block III | systems, linear and nonlinear | Systems, Linear Algebra |
| Block IV | Laplace transforms | Laplace |
| Advanced Topics | beyond the core syllabus | names the specific topic: Stability, Epidemiology, Chaos, Fourier Analysis, Poles & Stability, Nonlinear Oscillators |

Order cards within a block by syllabus lesson. **Practice applets** (problem generators, slug
`practice-<topic>`) go in the block their lesson belongs to, right after the demo for the same lesson,
with the tag `Practice` and the emerald icon (`ic-emerald`, `#4ade80`). There is no separate Practice
section. Card markup (copy an existing card and change it):

```html
        <a class="app-card" href="/my-slug/" style="--accent:#4d9fff">
          <div class="icon-tile ic-blue"><span class="icon-sym">∫</span></div>
          <div class="app-name">Short Applet Name</div>
          <div class="app-tag" style="--accent:#4d9fff">1st-Order</div>
        </a>
```

Icon classes and their matching `--accent` colors (use the same hex in both places):
`ic-blue #4d9fff`, `ic-sky #60a5fa`, `ic-cyan #2dd4ef`, `ic-teal #12c289`, `ic-emerald #4ade80`,
`ic-indigo #6e74f1`, `ic-purple #9b72e8`, `ic-rose #f46f7b`, `ic-orange #f5a623`, `ic-amber #fa8431`.
The icon is one to three characters or symbols (`∫`, `x′`, `λ`, `ℒ`, `x³`), or one emoji with
`class="icon-sym emoji"`. The "N Apps" count in the header updates itself.

## Course map

Textbook: Edwards, Penney & Calvis, *Differential Equations with Boundary Value Problems*, 6th ed.
41 lessons in four blocks. Existing applets per lesson, and the gaps still open:

| Lessons | Topic (textbook section) | Existing applets |
|---|---|---|
| **Block I** | **First-order ODEs and numerical methods** | |
| 1 | ODEs, solutions, IVPs; integrals as solutions; position/velocity from acceleration (§1.1–1.2) | — **open** |
| 2 | Separable equations (§1.4) | population (exponential case only) — **open for general separable** |
| 3–4 | Linear first-order, integrating factors; growth/decay, Newton's cooling, mixing (§1.5) | `mixing`, `cooling`, `population`, `practice-first-order` (practice) |
| 5 | Exponential vs logistic population models (§2.1) | `population` |
| 6 | Slope fields and solution curves (§1.3) | `slope-field` |
| 7 | Equilibria, phase lines, stability (§2.2) | `phase-line` |
| 8 | Air resistance, terminal speed (§2.3) | `air-resistance` |
| 9–11 | Euler, Improved Euler, RK4, `ode45` (§2.4–2.6) | `euler` (card "ODE Solvers") |
| 12 | Rocket propulsion, Tsiolkovsky; comparing solvers (§2.3) | `rocket` |
| **Block II** | **Second-order linear equations** | |
| 14 | Linear independence, Wronskian, superposition (§3.1–3.2) | — **open** |
| 15–16 | Characteristic equation; real, repeated, complex roots; Euler's formula (§3.3) | `char-roots`, `euler-formula`, `complex-plane`, `practice-homogeneous` (practice) |
| 17 | Mechanical vibrations: free, damped (§3.4) | `smd`, `simple-pendulum` |
| 18–19 | Undetermined coefficients, modification rule (§3.5) | `undetermined-coeff`, `practice-undetermined` (practice) |
| 20 | Variation of parameters (§3.5) | `practice-variation` (practice only) — **demo open** |
| 21–22 | Forced oscillations, resonance, practical vs pure resonance (§3.6) | `resonance` |
| 23 | RLC circuits (§3.7) | `rlc` |
| **Block III** | **Linear and nonlinear systems** | |
| 25 | First-order systems; converting higher-order ODEs; `ode45` for systems (§4.1, §4.3) | — **open** |
| 26 | Matrix form x′ = Ax + f(t), fundamental sets, Wronskian for systems (§5.1) | partly `linear-systems` — **open** |
| 27–28 | Eigenvalue method; phase-portrait gallery; complex eigenvalues (§5.2–5.3) | `linear-systems`, `eigenvectors`, `practice-systems` (practice) |
| 29 | Matrix exponential e^{At} (§5.6) | panel in `linear-systems` |
| 30 | Nonhomogeneous systems, variation of parameters (§5.7) | — **open** |
| 31 | Stability and the phase plane (§6.1) | `linear-systems`, `trdet` |
| 32 | Jacobian, linearization, hyperbolic equilibria (§6.2) | `linearization`, `practice-jacobian` (practice) |
| 33 | Predator–prey, competition, Lanchester combat models (§6.3) | `lotka-volterra`, `lanchester` |
| 34 | Nonlinear pendulum vs linearized; Duffing oscillator (§6.4) | `simple-pendulum`, `pendulum-phase`, `duffing` |
| 35 | SIR epidemic model, R₀, vaccination and quarantine (§6.3–6.4) | `sir` |
| **Block IV** | **Laplace transforms** | |
| 37 | Laplace and inverse transforms (§7.1) | `laplace`, `practice-laplace` (practice) |
| 38 | Solving IVPs by transform (§7.2) | `laplace` (IVP mode), `practice-laplace` (IVP mode) |
| 39 | Heaviside functions, t-shifting, piecewise and periodic inputs (§7.5) | `heaviside`, `practice-heaviside` (practice) — **periodic inputs open** |
| 40 | Dirac delta, impulses (§7.6) | `heaviside` (multiple impulses) |
| 41 | Applications: damping and resonance via Laplace, with translations (§7.3) | — **open** (related: `s-plane`, in Advanced Topics) |

Lessons 13, 24, and 36 are graded reviews. Other existing applets: `riemann` (Foundations), `fourier`,
`pendulum` (double pendulum, chaos) in Advanced Topics.

Students also work in MATLAB (the syllabus lists `ode45`, `quiver`, `roots`, `eig`, `expm`, `jacobian`,
`laplace`/`ilaplace`, `heaviside`, `dirac`, among others). An applet's expander may mention the MATLAB
equivalent, but applets must never require MATLAB.

## Testing and definition of done

An applet is done when **all** of these hold:

1. **Stress test is clean.** Serve the site, open <http://localhost:4245/>, paste
   `tools/qa-harness.js` into the browser console (or run it with a browser tool), then
   `qaStart(['your-slug'])` and poll `qaStatus()` until done. It must report `clean`. It catches JS errors,
   console errors, KaTeX errors, raw LaTeX on the page, NaN/undefined/Infinity in text, and sideways
   scrolling at 390 px. Keep the browser tab visible: hidden tabs throttle timers and a run crawls.
2. **The math is verified.** For every preset, check at least one displayed number or curve against an
   independent source: a hand calculation, a textbook example, a closed form vs RK4, or a known identity
   (e.g. e^{A·0} = I, period of a linear oscillator = 2π/ω). Include edge cases (zero damping, repeated
   roots, boundary parameter values). Note what you checked in the PR description.
3. **It looks right.** View it at desktop width and at phone width (~390 px): nothing overlaps, plots are
   readable, the controls stack above the plots on phones, and animations run smoothly.
4. **It matches the site.** Same `<head>`, back link, class names, colors, and tone as the template; the
   card is in the right section with the right tag; `<title>` matches the `<h1>`.
5. **The rest of the site is untouched**, except the one new card in `public/index.html` (and any
   *added* shared class in `style.css`, called out in the PR).

## Git and deployment

- Repo: <https://github.com/swwoodr/math245-demos>, default branch `main`.
- **Every push to `main` deploys to production** through Vercel's GitHub integration, about 20 seconds
  later. So work on a branch and open a pull request for review instead of pushing to `main`
  (unless the repo owner says otherwise):
  ```bash
  git switch -c applet/<slug>
  # ...build and test...
  git add public/<slug>/index.html public/index.html
  git commit -m "Add <Applet Name> applet (Lesson N)"
  git push -u origin applet/<slug>
  gh pr create --fill
  ```
- If preview deployments are enabled for the Vercel project, the PR shows a preview URL; check the applet
  there before asking for review.
- Stage specific files, not `git add -A`. `.DS_Store`, `node_modules/`, and `.claude/` are gitignored.
- Keep one applet (or one closely related group) per pull request.

## Starting prompt for Claude Code

Something like this works well as the first message in a session:

> Read CLAUDE.md. I want to add an applet for Lesson N: <topic>. Students should be able to <what they
> manipulate> and see <what it shows>. Check the course map and the closest existing applets first, then
> propose a short design (controls, plots, presets, what the expander explains) before building. Build it
> from templates/applet-template.html, add its card, run the QA harness, and verify the math against
> <a textbook example or hand calculation>. Then open a pull request.
