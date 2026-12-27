"use strict";

const byId = id => document.getElementById(id);
const all = selector => Array.from(document.querySelectorAll(selector));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Each run has its own ticket store. A lost reply must not undo the write.
const fire = byId("fire");
const steps = all("#trace li");
const statusLabel = byId("run-status");
fire.addEventListener("click", async () => {
  if (fire.getAttribute("aria-disabled") === "true") return;
  fire.setAttribute("aria-disabled", "true");
  statusLabel.textContent = "Running";
  steps.forEach(step => step.classList.add("pending"));

  const receipts = new Map();
  function post(key) {
    if (receipts.has(key)) return { status: 200, ticket: receipts.get(key) };
    const ticket = 1042 + receipts.size;
    receipts.set(key, ticket);
    return { status: 201, ticket };
  }

  const key = "req_8f2a";
  async function reveal(index) {
    if (index && !reducedMotion.matches) {
      await new Promise(resolve => setTimeout(resolve, 440));
    }
    steps[index].classList.remove("pending");
  }
  await reveal(0);
  const original = post(key);
  steps[1].firstChild.textContent = `Server commits Ticket #${original.ticket} `;
  await reveal(1);
  await reveal(2);
  await reveal(3);
  const retry = post(key);
  steps[4].firstChild.textContent = `Server replays ${retry.status} OK `;
  steps[4].querySelector("code").textContent = `Total tickets = ${receipts.size}, Duplicates = ${receipts.size - 1}`;
  await reveal(4);
  statusLabel.textContent = "Complete";
  fire.removeAttribute("aria-disabled");
});

function selectButton(buttons, current) {
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(button === current));
  }
}

// Posted amounts in cents and SHA-256 prefixes from the two public CSV fixtures.
const feeds = [
  { digest: "d4a6fee1d1be", charges: [4000, 1010, 2225, 765], juniper: [2225], closing: 27225 },
  { digest: "84e40b7eef2b", charges: [3000, 2000, 5000, 7000, 1500, 2500, 4000, 5000], juniper: [5000, 2500, 5000], closing: 39225 }
];
const money = cents => `$${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
const sum = cents => cents.reduce((total, value) => total + value, 0);
const days = all("[data-day]");

function showLedger(button) {
  selectButton(days, button);
  const replay = button.dataset.day === "2";
  const batches = replay ? [feeds[0], feeds[1], feeds[1]] : [feeds[0]];
  const ledger = new Map();
  for (const batch of batches) {
    if (!ledger.has(batch.digest)) ledger.set(batch.digest, batch);
  }
  const posted = [...ledger.values()];
  const count = posted.flatMap(batch => batch.charges).length;
  const last = posted.at(-1);
  const expected = 25000 + sum(posted.flatMap(batch => batch.juniper));
  const gap = expected - last.closing;
  byId("row-count").textContent = `${count} posted · ${posted.length * 10 - count} quarantined`;
  const totals = posted.map(batch => sum(batch.charges));
  byId("ledger-total").textContent = replay
    ? totals.map(money).join(" + ") + " = " + money(sum(totals))
    : "Posted " + money(sum(totals));
  byId("account").textContent = `Juniper Logistics · ${money(expected)} expected, ${money(last.closing)} reported. `
    + (gap ? `${money(gap)} closing balance shortfall.` : "Balance matches.");
  byId("account").classList.toggle("warning", gap > 0);
  byId("digest").querySelector("span").textContent = `SHA-256 ${last.digest}… · `
    + (batches.length > ledger.size ? "Replay blocked, $0.00 added" : "File recorded");
}
days.forEach(button => button.addEventListener("click", () => showLedger(button)));
showLedger(days[0]);

// Regular-session ACME prints after corrections and cancellations. Prices in cents.
const prints = [
  { id: "a1", time: "09:30:00.000", shares: 100, price: 1010 },
  { id: "a2", time: "09:30:00.000", shares: 50, price: 1020 },
  { id: "a1", time: "09:30:00.000", shares: 100, price: 1010 },
  { id: "a3", time: "11:15:00.000", shares: 100, price: 1005 },
  { id: "a5", time: "15:59:59.999", shares: 150, price: 1030 }
];
const keys = all("[data-key]");
function showTape(button) {
  selectButton(keys, button);
  const seen = new Set();
  let volume = 0;
  let turnover = 0;
  for (const trade of prints) {
    const key = trade[button.dataset.key];
    if (seen.has(key)) continue;
    seen.add(key);
    volume += trade.shares;
    turnover += trade.price * trade.shares;
  }
  const precise = button.dataset.key === "id";
  byId("trades").textContent = `${volume} shares · $${(turnover / volume / 100).toFixed(3)} VWAP`;
  byId("trade-result").textContent = precise
    ? "Event IDs keep a1 and a2. Only the duplicate a1 is removed."
    : "Timestamp drops a2 as well as the replay. The tape loses 50 shares at $10.20.";
  byId("trade-result").classList.toggle("warning", !precise);
}
keys.forEach(button => button.addEventListener("click", () => showTape(button)));
showTape(keys[1]);

const clock = timeZone => new Intl.DateTimeFormat("en-US", {
  timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short"
});
const phoenix = clock("America/Phoenix");
const newYork = clock("America/New_York");
function tick() {
  const now = new Date();
  const eastern = newYork.format(now);
  byId("ny-time").textContent = eastern;
  byId("phx-time").textContent = phoenix.format(now);
  byId("phx-hours").textContent = eastern.includes("EDT") ? "06:30 to 13:00" : "07:30 to 14:00";
}

const tabs = all('[role="tab"]');
let timer;
function selectTab(tab) {
  for (const candidate of tabs) {
    const active = candidate === tab;
    candidate.setAttribute("aria-selected", String(active));
    candidate.tabIndex = active ? 0 : -1;
    byId(candidate.getAttribute("aria-controls")).hidden = !active;
  }
  clearInterval(timer);
  if (tab.id === "market-tab") {
    tick();
    timer = setInterval(tick, 1000);
  }
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", event => {
    const positions = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    const next = tabs[(positions[event.key] + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
});
all("[data-demo]").forEach(link => link.addEventListener("click", () => selectTab(byId(link.dataset.demo))));

const filters = all(".filters button");
const repos = all(".repo");
function filterRepos(button) {
  const filter = button.dataset.filter;
  selectButton(filters, button);
  repos.forEach(repo => { repo.hidden = filter !== "all" && repo.dataset.filter !== filter; });
  const count = repos.filter(repo => !repo.hidden).length;
  byId("filtered").textContent = `${count} ${count === 1 ? "repository" : "repositories"} shown`;
}
filters.forEach(button => button.addEventListener("click", () => filterRepos(button)));
// A reader returning from a case study may have filtered the target out.
window.addEventListener("hashchange", () => {
  const target = byId(location.hash.slice(1));
  if (repos.includes(target) && target.hidden) {
    filterRepos(filters[0]);
    target.scrollIntoView();
  }
});

const email = byId("email");
const copy = byId("copy-email");
const toast = document.querySelector(".toast");
let resetFeedback;
async function copyEmail() {
  clearTimeout(resetFeedback);
  try {
    await navigator.clipboard.writeText(email.textContent);
    copy.querySelector("span").textContent = "Copied";
    copy.querySelector("use").setAttribute("href", "#pass");
    toast.textContent = "Copied " + email.textContent;
  } catch {
    email.focus();
    window.getSelection().selectAllChildren(email);
    toast.textContent = "Clipboard unavailable. Copy the selected email address.";
  }
  resetFeedback = setTimeout(() => {
    copy.querySelector("span").textContent = "Copy Email";
    copy.querySelector("use").setAttribute("href", "#copy");
    toast.textContent = "";
  }, 2400);
}
copy.addEventListener("click", copyEmail);

// Reuse the page's destinations so the palette and repository list stay in sync.
const palette = byId("palette");
const input = palette.querySelector("input");
const list = byId("commands");
const commands = [
  { label: "View Resume", href: "resume.html", icon: "file" },
  { label: "Interactive Demos", href: "#demos", icon: "terminal", keywords: "playground retry billing market clock" },
  { label: "Copy Email", action: copyEmail, icon: "copy", keywords: email.textContent },
  { label: "Email Riley", href: email.href, icon: "mail", keywords: "contact" },
  ...all(".repo h3 a").map(link => ({
    label: link.textContent.trim(), href: link.href, icon: "github", type: "GitHub", keywords: link.pathname.split("/").at(-1)
  })),
  ...all('.repo .study[href^="cases/"]').map(link => ({
    label: link.dataset.title, href: link.href, icon: "file", type: "Case study"
  })),
  ...all("nav a:not([href='#demos'])").map(link => ({ label: link.textContent, href: link.hash, icon: "layers" }))
];
let active = 0;
let matches;
function highlight(index) {
  if (!matches.length) return;
  active = (index + matches.length) % matches.length;
  const selected = list.children[active];
  for (const item of list.children) item.setAttribute("aria-selected", String(item === selected));
  input.setAttribute("aria-activedescendant", selected.id);
  selected.scrollIntoView({ block: "nearest" });
}
function search() {
  const words = input.value.trim().toLowerCase().split(/\s+/);
  matches = commands.filter(command => {
    const text = [command.label, command.type].join(" ").toLowerCase();
    const aliases = (command.keywords || "").split(/[ -]/);
    return words.every(word => text.includes(word) || command.keywords?.startsWith(word)
      || aliases.some(alias => alias.startsWith(word)));
  });
  input.removeAttribute("aria-activedescendant");
  list.replaceChildren();
  byId("empty").hidden = matches.length > 0;
  matches.forEach((command, i) => {
    const option = document.createElement("div");
    option.setAttribute("role", "option");
    option.id = "command-" + i;
    option.innerHTML = `<svg aria-hidden="true"><use href="#${command.icon}"/></svg><span></span><small></small>`;
    option.querySelector("span").textContent = command.label;
    option.querySelector("small").textContent = command.type || "";
    option.addEventListener("click", () => execute(command));
    list.append(option);
  });
  highlight(0);
}
function execute(command) {
  if (!command) return;
  palette.close();
  if (command.action) command.action();
  else location.assign(command.href);
}
function openPalette() {
  input.value = "";
  palette.showModal();
  search();
  input.focus();
}
if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
  all("[data-keys]").forEach(key => { key.textContent = "Ctrl+K"; });
}
all("[data-menu]").forEach(button => button.addEventListener("click", openPalette));
palette.querySelector("button").addEventListener("click", () => palette.close());
palette.addEventListener("click", event => {
  if (event.target === palette) palette.close();
});
input.addEventListener("input", search);
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    execute(matches[active]);
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    highlight(active + (event.key === "ArrowDown" ? 1 : -1));
  }
});
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (palette.open) palette.close();
    else openPalette();
  }
});
