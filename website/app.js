import {
  variants,
  names,
  entries,
  traceFor,
  decision,
  label,
  prefixAt,
  csv,
  review,
} from "./engine.mjs";
const $ = (s) => document.querySelector(s);
let data,
  row,
  variant = "plain",
  frame = 0,
  page = 0,
  timer = null,
  epoch = 0,
  restoredKey = null;
const notes = new Map(),
  motion = matchMedia("(prefers-reduced-motion: reduce)"),
  ns = "http://www.w3.org/2000/svg",
  measure = document.createElement("canvas").getContext("2d");
const pageSize = 8;
let currentTrace;
function text(s, v) {
  $(s).textContent = v;
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  playLabel();
}
function noteKey() {
  return `word-circuit-note-${row}-${variant}`;
}
function restoreNote() {
  if (!data) return;
  const key = noteKey();
  if (key === restoredKey) return;
  restoredKey = key;
  try {
    if (!notes.has(key)) notes.set(key, localStorage.getItem(key) || "");
    text(
      "#note-status",
      notes.get(key)
        ? "Note restored for this tab."
        : "No note for this saved trace yet.",
    );
  } catch {
    text(
      "#note-status",
      "Browser storage unavailable. This tab keeps your note; export it before closing.",
    );
  }
  $("#note").value = notes.get(key) || "";
}
function svg(parent, name, attrs, value) {
  const e = document.createElementNS(ns, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (value !== undefined) e.textContent = value;
  parent.append(e);
  return e;
}
function drawPayload() {
  const chart = $("#payload"),
    width = chart.parentElement.getBoundingClientRect().width,
    counts = data?.summary.transition_payload_bytes || {
      native_dense64: 120398304,
      dense32: 60199152,
      csr32: 3878141,
      implicit_bfs: 1835342,
    },
    rows = [
      ["Native dense64", "native_dense64", "dense"],
      ["Dense32 control", "dense32", "control"],
      ["Conventional CSR", "csr32", "sparse"],
      ["Compact breadth-first", "implicit_bfs", "compact"],
    ];
  chart.replaceChildren();
  chart.setAttribute("viewBox", `0 0 ${width} 316`);
  svg(
    chart,
    "title",
    { id: "payload-title" },
    "Transition-array payload bytes, four representations on a common zero baseline; shared metadata excluded equally",
  );
  rows.forEach(([name, key, cls], i) => {
    const y = 22 + i * 76;
    svg(chart, "text", { x: 0, y }, name);
    svg(
      chart,
      "text",
      { x: width, y, "text-anchor": "end" },
      (counts[key] / 1e6).toFixed(2),
    );
    const bar = svg(chart, "rect", {
      x: 0,
      y: y + 14,
      width: (width * counts[key]) / counts.native_dense64,
      height: 24,
      class: "bar " + cls,
      "data-representation": key,
    });
    svg(
      bar,
      "title",
      {},
      name + ": " + counts[key].toLocaleString() + " bytes",
    );
  });
  svg(chart, "text", { x: 0, y: 313 }, "Zero baseline · shared scale");
}
function prefixLines(value, width) {
  measure.font = "16px " + getComputedStyle(document.body).fontFamily;
  const lines = [];
  let line = "";
  for (const token of value.split(" ")) {
    const next = line ? line + " " + token : token;
    if (line && measure.measureText(next).width > width) {
      lines.push(line);
      line = token;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function drawCircuit() {
  if (!data || !currentTrace) return;
  const chart = $("#circuit"),
    f = currentTrace.frames[frame],
    before = prefixAt(data, currentTrace, frame),
    after = prefixAt(data, currentTrace, frame + 1),
    width = chart.parentElement.getBoundingClientRect().width,
    vertical = width < 700,
    boxWidth = vertical ? width - 16 : (width - 176) / 2,
    beforeLines = prefixLines(before, boxWidth - 24),
    afterLines = prefixLines(after, boxWidth - 24),
    boxHeight = 54 + 22 * Math.max(beforeLines.length, afterLines.length),
    height = vertical ? boxHeight * 2 + 140 : boxHeight + 52;
  chart.replaceChildren();
  chart.setAttribute("viewBox", `0 0 ${width} ${height}`);
  chart.style.height = height + "px";
  svg(
    chart,
    "title",
    { id: "circuit-title" },
    `Before state ${f.state}: ${before}. Emitted ${label(data, f.emitted)}. After state ${f.next_state}: ${after}. ${decision(f, data.summary.prefix_states_without_sink)}.`,
  );
  const box = (x, y, title, lines) => {
    svg(chart, "rect", { x, y, width: boxWidth, height: boxHeight, rx: 12 });
    svg(
      chart,
      "text",
      {
        x: x + boxWidth / 2,
        y: y + 25,
        "text-anchor": "middle",
        "font-size": 14,
      },
      title,
    );
    lines.forEach((line, i) =>
      svg(
        chart,
        "text",
        {
          x: x + boxWidth / 2,
          y: y + 51 + i * 22,
          "text-anchor": "middle",
          "font-size": 16,
        },
        line,
      ),
    );
  };
  let tx, ty;
  if (vertical) {
    box(8, 4, "Before · state " + f.state, beforeLines);
    box(8, boxHeight + 132, "After · state " + f.next_state, afterLines);
    tx = width / 2 - 66;
    ty = boxHeight + 44;
    svg(chart, "path", {
      d: `M${width / 2} ${boxHeight + 4}V${ty - 6}m-7-8 7 8 7-8M${width / 2} ${ty + 56}V${boxHeight + 126}m-7-8 7 8 7-8`,
      class: "signal",
    });
  } else {
    box(4, 16, "Before · state " + f.state, beforeLines);
    box(width - boxWidth - 4, 16, "After · state " + f.next_state, afterLines);
    tx = width / 2 - 66;
    ty = 16 + (boxHeight - 56) / 2;
    const y = ty + 28;
    svg(chart, "path", {
      d: `M${boxWidth + 4} ${y}H${tx - 6}m-8-7 8 7-8 7M${tx + 132} ${y}H${width - boxWidth - 10}m-8-7 8 7-8 7`,
      class: "signal",
    });
  }
  svg(chart, "rect", {
    x: tx,
    y: ty,
    width: 132,
    height: 56,
    rx: 28,
    class: "emitted",
  });
  svg(
    chart,
    "text",
    {
      x: tx + 66,
      y: ty + 35,
      "text-anchor": "middle",
      "font-size": 20,
      class: "emitted-text",
    },
    label(data, f.emitted),
  );
  text(
    "#permission",
    `Emitted token ${f.allowed ? "was permitted" : "was not permitted (or inactive)"}. Native and compact states agree.`,
  );
  for (const [id, value] of [
    ["before-state", f.state],
    ["before-prefix", before],
    ["emitted-token", label(data, f.emitted)],
    ["after-state", f.next_state],
    ["after-prefix", after],
    ["allowed", String(f.allowed)],
  ])
    text("#" + id, value);
}
function playLabel() {
  const last = currentTrace && frame === currentTrace.frames.length - 1;
  text(
    "#play",
    timer
      ? "Pause saved path"
      : motion.matches
        ? last
          ? "Restart saved path"
          : "Next saved frame"
        : last
          ? "Replay saved path"
          : "Play saved path",
  );
}
function select(r) {
  if (!data) return;
  stop();
  row = r;
  frame = 0;
  restoreNote();
  renderEntries();
  render();
}
function renderEntries() {
  if (!data) return;
  const focus = document.activeElement?.id;
  const all = entries(data, $("#search").value);
  page = Math.min(page, Math.max(0, Math.ceil(all.length / pageSize) - 1));
  const list = $("#choices");
  list.replaceChildren();
  for (const t of all.slice(page * pageSize, (page + 1) * pageSize)) {
    const b = document.createElement("button");
    b.id = "choice-" + t.row;
    b.setAttribute("aria-pressed", String(t.row === row));
    const strong = document.createElement("strong");
    strong.textContent = t.word;
    const small = document.createElement("small");
    small.textContent = t.phones.join(" ");
    b.append(strong, small);
    b.onclick = () => select(t.row);
    list.append(b);
  }
  text("#count", `${all.length} of 64 saved pronunciations`);
  text(
    "#page",
    all.length
      ? `${page + 1} / ${Math.ceil(all.length / pageSize)}`
      : "No matches",
  );
  $("#prev-page").disabled = page === 0;
  $("#next-page").disabled = (page + 1) * pageSize >= all.length;
  if (!all.length) {
    const p = document.createElement("p");
    p.textContent =
      "No saved pronunciation matches. Clear the search to restore the list.";
    list.append(p);
  }
  const selectedIndex = all.findIndex((t) => t.row === row),
    selectedPage = Math.floor(selectedIndex / pageSize);
  $("#selection-context").hidden = selectedIndex >= 0 && selectedPage === page;
  text(
    "#selection-message",
    selectedIndex < 0
      ? "The current review stays open outside this search."
      : "The current review stays open on another page of the list.",
  );
  $("#clear-search").hidden = !$("#search").value;
  if (focus) {
    const target = document.getElementById(focus);
    if ((focus === "prev-page" || focus === "next-page") && target?.disabled)
      $("#choices button")?.focus({ preventScroll: true });
    else target?.focus({ preventScroll: true });
  }
}
function render() {
  if (!data) return;
  const focus = document.activeElement?.id,
    railLeft = $("#rail").scrollLeft;
  currentTrace = traceFor(data, row, variant);
  frame = Math.max(0, Math.min(frame, currentTrace.frames.length - 1));
  const t = currentTrace,
    f = t.frames[frame];
  text("#word", t.word);
  text(
    "#pronunciation",
    `${t.phones.join(" · ")} · source dictionary row ${t.row}`,
  );
  text(
    "#status",
    `Verified ${t.id}, frame ${frame + 1}. Native and compact lexicon states agree.`,
  );
  text("#position", `${frame + 1} of ${t.frames.length}`);
  $("#back").disabled = frame === 0;
  $("#next").disabled = frame === t.frames.length - 1;
  $("#variants").replaceChildren();
  for (const v of variants) {
    const b = document.createElement("button");
    b.id = "variant-" + v;
    b.textContent = names[v];
    b.setAttribute("aria-pressed", String(v === variant));
    b.onclick = () => {
      if (!data || !currentTrace) return;
      stop();
      variant = v;
      frame = 0;
      restoreNote();
      render();
    };
    $("#variants").append(b);
  }
  const rail = $("#rail");
  rail.replaceChildren();
  t.frames.forEach((f, i) => {
    const b = document.createElement("button");
    b.id = "frame-" + i;
    b.setAttribute("aria-label", `Frame ${i + 1}: ${label(data, f.emitted)}`);
    b.setAttribute("aria-pressed", String(i === frame));
    b.textContent = label(data, f.emitted);
    const n = document.createElement("small");
    n.textContent = String(i + 1);
    b.append(n);
    b.onclick = () => {
      if (!data || !currentTrace) return;
      stop();
      frame = i;
      render();
    };
    rail.append(b);
  });
  text("#decision", decision(f, data.summary.prefix_states_without_sink));
  drawCircuit();
  $("#valid").replaceChildren();
  f.valid_tokens.forEach((i) => {
    const x = document.createElement("span");
    x.textContent = label(data, i);
    $("#valid").append(x);
  });
  text(
    "#words",
    f.words.length ? f.words.join(", ") : "No completed word at this state.",
  );
  restoreNote();
  playLabel();
  rail.scrollLeft = railLeft;
  const active = $("#frame-" + frame),
    bounds = rail.getBoundingClientRect(),
    position = active.getBoundingClientRect();
  if (position.left < bounds.left)
    rail.scrollLeft -= bounds.left - position.left;
  else if (position.right > bounds.right)
    rail.scrollLeft += position.right - bounds.right;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}
function download(name, body, type) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([body], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function load(retrying = false) {
  const retry = $("#retry");
  if (retry.getAttribute("aria-disabled") === "true") return;
  if (retrying) retry.setAttribute("aria-disabled", "true");
  const request = ++epoch;
  stop();
  data = null;
  currentTrace = null;
  $("#workspace").hidden = true;
  for (const id of ["json", "csv", "play", "back", "next"])
    $("#" + id).disabled = true;
  if (!retrying) retry.hidden = true;
  text("#status", "Loading and checking saved evidence…");
  try {
    const pin = await fetch("release.json", { cache: "no-store" });
    if (!pin.ok) throw Error(`release.json returned ${pin.status}`);
    const expected = await pin.json();
    if (
      expected.data_sha256 !==
      "249c07f0ac6b40efa061cbb26f32fa6f4e72a711be64d9a53e7d00ae8770a1d0"
    )
      throw Error("Unexpected saved-trace pin");
    const r = await fetch("data.json", { cache: "no-store" });
    if (!r.ok) throw Error(`data.json returned ${r.status}`);
    const raw = await r.arrayBuffer(),
      hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
    if (hash !== expected.data_sha256)
      throw Error("Saved evidence hash mismatch");
    if (request !== epoch) return;
    const verified = JSON.parse(new TextDecoder().decode(raw));
    if (verified.traces.length !== 320 || verified.summary.mismatches !== 0)
      throw Error("Saved trace census missing");
    data = verified;
    row ??= data.traces[0].row;
    $("#workspace").hidden = false;
    restoreNote();
    renderEntries();
    render();
    drawPayload();
    for (const id of ["json", "csv", "play"]) $("#" + id).disabled = false;
    if (document.activeElement === retry) $("#word").focus();
    retry.hidden = true;
  } catch (e) {
    if (request !== epoch) return;
    data = null;
    currentTrace = null;
    $("#workspace").hidden = true;
    for (const id of ["json", "csv", "play", "back", "next"])
      $("#" + id).disabled = true;
    text(
      "#status",
      `Evidence unavailable: ${e.message}. Retry to verify the saved traces again.`,
    );
    $("#retry").hidden = false;
  } finally {
    retry.removeAttribute("aria-disabled");
  }
}
$("#search").oninput = () => {
  if (!data) return;
  stop();
  page = 0;
  renderEntries();
};
$("#prev-page").onclick = () => {
  if (!data) return;
  stop();
  page = Math.max(0, page - 1);
  renderEntries();
};
$("#next-page").onclick = () => {
  if (!data) return;
  stop();
  page++;
  renderEntries();
};
$("#back").onclick = () => {
  if (!data || !currentTrace) return;
  stop();
  frame--;
  render();
};
$("#next").onclick = () => {
  if (!data || !currentTrace) return;
  stop();
  frame++;
  render();
};
$("#play").onclick = () => {
  if (!data || !currentTrace) return;
  if (timer) {
    stop();
    return;
  }
  if (motion.matches) {
    frame = frame === currentTrace.frames.length - 1 ? 0 : frame + 1;
    render();
    return;
  }
  if (frame === currentTrace.frames.length - 1) frame = 0;
  timer = setInterval(() => {
    frame++;
    if (frame === currentTrace.frames.length - 1) {
      clearInterval(timer);
      timer = null;
    }
    render();
  }, 600);
  render();
};
$("#note").onfocus = stop;
$("#search").onfocus = stop;
$("#note").oninput = () => {
  if (!data || !currentTrace) return;
  notes.set(noteKey(), $("#note").value);
  try {
    localStorage.setItem(noteKey(), $("#note").value);
    text("#note-status", "Note saved in this browser.");
  } catch {
    text(
      "#note-status",
      "Browser storage unavailable. This tab keeps your note; export it before closing.",
    );
  }
};
$("#json").onclick = () => {
  if (data && currentTrace)
    download(
      "word-circuit-review.json",
      JSON.stringify(
        review(data, currentTrace, frame, $("#note").value),
        null,
        2,
      ) + "\n",
      "application/json",
    );
};
$("#csv").onclick = () => {
  if (data && currentTrace)
    download("word-circuit-trace.csv", csv(data, currentTrace), "text/csv");
};
$("#clear-search").onclick = () => {
  if (!data) return;
  stop();
  $("#search").value = "";
  page = 0;
  renderEntries();
  $("#search").focus();
};
$("#show-selected").onclick = () => {
  if (!data) return;
  stop();
  $("#search").value = "";
  page = Math.floor(entries(data).findIndex((t) => t.row === row) / pageSize);
  renderEntries();
  $("#choice-" + row).focus();
};
$(".cta").onclick = (event) => {
  if (!data) return;
  event.preventDefault();
  stop();
  history.replaceState(null, "", "#desk");
  $("#search").value = "";
  page = 0;
  variant = "plain";
  select(data.traces[0].row);
  $("#word").focus();
};
motion.addEventListener("change", stop);
let resizeFrame;
const resize = new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    drawPayload();
    drawCircuit();
  });
});
resize.observe($(".bar-scroll"));
resize.observe($(".trace-detail"));
$("#retry").onclick = () => load(true);
$("#theme").onclick = () => {
  document.body.classList.toggle("dark");
  text(
    "#theme",
    document.body.classList.contains("dark") ? "Light mode" : "Dark mode",
  );
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
new IntersectionObserver(
  (es) => {
    if (!es[0].isIntersecting) stop();
  },
  { threshold: 0 },
).observe($(".circuit-wrap"));
drawPayload();
load();
