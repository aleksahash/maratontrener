import { CITIES, DAYS, LEVELS, RACES, today, daysBetween, formatDate, validDate, validatePlan } from './logic.js';
import { loadWeather } from './weather.js';

const $ = selector => document.querySelector(selector);
const orderedDays = [1, 2, 3, 4, 5, 6, 0];
const cityOptions = () => Object.entries(CITIES).map(([key, [name]]) => [key, name]);
const km = value => Number(value).toLocaleString('sr-Latn-RS', { maximumFractionDigits: 3 });
const planURL = id => '/api/planovi/' + id;

async function api(url, method = 'GET', data) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000), method, headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.message ?? 'Proveri unete podatke.'), result, { status: response.status });
  return result;
}

function node(tag, content, className) {
  const item = document.createElement(tag);
  if (content != null) item.textContent = content;
  if (className) item.className = className;
  return item;
}

function options(select, values, selected) {
  select.replaceChildren(...values.map(([value, label]) => new Option(label, value, false, String(value) === String(selected))));
}

function link(text, href) {
  const anchor = node('a', text, 'button');
  anchor.href = href;
  return anchor;
}

function button(text, action, extra = '') {
  const control = node('button', text, 'button ' + extra);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

function errorList(target, errors) {
  const messages = Object.values(errors);
  target.hidden = !messages.length;
  const list = node('ul');
  list.append(...messages.map(message => node('li', message)));
  target.replaceChildren(list);
  if (messages.length) target.focus();
}

async function home() {
  const training = $('#today-training');
  const city = $('#weather-city');
  options(city, cityOptions(), 'beograd');
  const initialWeather = loadWeather(city, $('#forecast'));
  let plan;
  try {
    const plans = await api('/api/planovi');
    const current = plans.find(item => item.datum_trke >= today());
    plan = current ? await api(planURL(current.id)) : undefined;
    if (!plan) {
      training.replaceChildren(node('p', plans.length ? 'Tvoji planovi su završeni. Dodaj plan za sledeću trku.' : 'Još nemaš plan. Napravi ga da vidiš šta je na rasporedu danas.'));
    } else {
      const action = $('#hero-action');
      action.textContent = 'Otvori moj plan';
      action.href = '/moj-plan?id=' + plan.id;
      const session = plan.treninzi.find(item => item.datum === today());
      const heading = session?.tip ?? (plan.datum_trke === today() ? 'Dan trke' : 'Dan za odmor');
      const detail = session?.zavrsen ? (session.opcija === 'cucnjevi' ? 'Evidentirani su čučnjevi.' : 'Aktivnost je evidentirana.') : session
        ? `${km(session.plan_km)} km · oko ${session.trajanje} min` : `${RACES[plan.distanca].label} · ${formatDate(plan.datum_trke)}`;
      const done = plan.treninzi.filter(item => item.zavrsen && item.plan_km).length;
      const total = plan.treninzi.filter(item => item.plan_km).length;
      const bar = node('progress');
      bar.max = total || 1;
      bar.value = done;
      bar.setAttribute('aria-label', 'Napredak plana');
      training.replaceChildren(node('h3', heading), node('p', detail), bar, node('p', `${done} od ${total} završenih treninga`, 'small'));
    }
  } catch (error) {
    if (error.status === 401) training.replaceChildren(node('p', 'Prijavi se da vidiš svoj plan.'), button('Prijava', openAccount));
    else training.textContent = error.message;
  }
  if (plan) initialWeather.setPlan(plan);
}

function newPlan() {
  const form = $('#plan-form');
  const get = name => form.elements.namedItem(name);
  options(get('distanca'), [['', 'Izaberi distancu'], ...Object.entries(RACES).map(([value, race]) => [value, race.label])]);
  options(get('nivo'), [['', 'Izaberi nivo'], ...Object.entries(LEVELS)]);
  options(get('dugi_dan'), [['', 'Automatski · prednost vikendu'], ...orderedDays.map(day => [day, DAYS[day]])]);
  for (const day of orderedDays) {
    const label = node('label');
    const input = node('input');
    input.type = 'checkbox';
    input.name = 'dan';
    input.value = day;
    label.append(input, ' ' + DAYS[day]);
    $('#days').append(label);
  }
  form.addEventListener('input', () => {
    const date = get('datum_trke').value;
    const days = validDate(date) ? daysBetween(today(), date) : 0;
    $('#weeks').textContent = days > 0 ? `Do trke ima ${days} dana (${(days / 7).toFixed(1)} nedelja).` : '';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    const fields = new FormData(form);
    const data = { ...Object.fromEntries(fields), dani: fields.getAll('dan').map(Number) };
    delete data.dan;
    const { errors } = validatePlan({ ...data, ime: 'Korisnik' });
    const target = $('#plan-errors');
    errorList(target, errors);
    if (Object.keys(errors).length) return;
    submit.disabled = true;
    try {
      const { id } = await api('/api/planovi', 'POST', data);
      location.assign('/moj-plan?id=' + id);
    } catch (error) {
      if (error.status === 401) openAccount();
      errorList(target, error.errors ?? { server: error.message });
      submit.disabled = false;
    }
  });
}

const editor = () => $('#editor');
function field(label, control) {
  const wrapper = node('label', label);
  wrapper.append(control);
  return wrapper;
}

function dialogForm(title, fields, submitText, onSave, extra = []) {
  const dialog = editor();
  const form = $('#editor-form');
  const error = node('p', '', 'errors');
  error.hidden = true;
  error.setAttribute('role', 'alert');
  const save = node('button', submitText, 'button');
  const controls = node('div', null, 'actions');
  controls.append(save, button('Otkaži', () => dialog.close(), 'secondary'), ...extra);
  form.replaceChildren(node('h2', title), ...fields, error, controls);
  form.onsubmit = async event => {
    event.preventDefault();
    save.disabled = true;
    error.hidden = true;
    try {
      await onSave();
      dialog.close();
    } catch (failure) {
      error.textContent = failure.message;
      error.hidden = false;
    } finally {
      save.disabled = false;
    }
  };
  dialog.showModal();
}

function numeric(value) {
  const input = node('input');
  input.type = 'number';
  input.step = 'any';
  input.value = value ?? '';
  return input;
}

function record(plan, item, refresh) {
  const base = planURL(plan.id) + '/treninzi';
  const url = item ? `${base}/${item.id}` : base;
  const distance = numeric(item?.stvarno_km);
  const minutes = numeric(item?.stvarno_min);
  const option = node('select');
  options(option, [['trcanje', 'Trčanje'], ['cucnjevi', 'Čučnjevi umesto laganog treninga']], item?.opcija);
  const distanceField = field('Pređena kilometraža (km)', distance);
  const canSubstitute = item?.plan_km && !item.tip.startsWith('Dugo');
  const sync = () => { distanceField.hidden = option.value === 'cucnjevi'; };
  option.addEventListener('change', sync);
  sync();
  const fields = [distanceField, field('Trajanje (min)', minutes)];
  if (canSubstitute) fields.unshift(field('Vrsta aktivnosti', option), node('p', 'Čučnjevi se beleže kao zasebna aktivnost sa 0 pređenih kilometara.', 'small'));
  const clear = item?.zavrsen ? [button('Obriši zapis', async () => {
    if (!confirm('Obrisati evidentiranu aktivnost?')) return;
    try {
      await api(url + '?zapis=1', 'DELETE');
      editor().close();
      await refresh();
    } catch (error) { alert(error.message); }
  }, 'secondary danger')] : [];
  dialogForm(item ? item.tip : 'Današnja dodatna aktivnost', fields, 'Sačuvaj aktivnost', async () => {
    await api(url, item ? 'PATCH' : 'POST', {
      opcija: canSubstitute ? option.value : 'trcanje',
      stvarno_km: distance.value, stvarno_min: minutes.value, zavrsen: true
    });
    await refresh();
  }, clear);
}

function drawPlan(target, plans, plan, refresh) {
  const select = node('select');
  select.setAttribute('aria-label', 'Izaberi sačuvani plan');
  options(select, plans.map(item => [item.id, item.ime + ' · ' + RACES[item.distanca].label]), plan.id);
  select.onchange = () => { location.href = '/moj-plan?id=' + select.value; };
  const header = node('article', null, 'panel plan-summary');
  const bar = node('progress');
  const logged = plan.treninzi.filter(item => item.zavrsen);
  const total = plan.treninzi.filter(item => item.plan_km).length;
  const done = logged.filter(item => item.plan_km).length;
  bar.max = total || 1;
  bar.value = done;
  bar.setAttribute('aria-label', 'Završeni treninzi');
  const stats = node('div', null, 'stats');
  const actual = logged.reduce((sum, item) => sum + item.stvarno_km, 0);
  for (const [value, label] of [[`${done}/${total}`, 'Završeni treninzi'], [`${km(actual)} km`, 'Pređena kilometraža'], [logged.length * 10 + ' XP', 'Poeni aktivnosti']]) {
    const box = node('div');
    box.append(node('strong', value), label);
    stats.append(box);
  }
  const actions = node('div', null, 'actions');
  const current = today();
  if (current >= plan.pocetak && current <= plan.datum_trke && !plan.treninzi.some(item => item.datum === current))
    actions.append(button('Zabeleži današnju aktivnost', () => record(plan, null, refresh)));
  actions.append(button('Uredi ime plana', () => {
    const name = node('input');
    name.value = plan.ime;
    dialogForm('Uredi plan', [field('Ime ili nadimak', name)], 'Sačuvaj', async () => {
      await api(planURL(plan.id), 'PATCH', { ime: name.value });
      await refresh();
    });
  }, 'secondary'), button('Obriši plan', async () => {
    if (!confirm('Obrisati plan i sve njegove treninge?')) return;
    try {
      await api(planURL(plan.id), 'DELETE');
      location.assign('/moj-plan');
    } catch (error) { alert(error.message); }
  }, 'secondary danger'));
  header.append(select, node('h2', RACES[plan.distanca].label),
    node('p', `Trka ${formatDate(plan.datum_trke)} · Beograd · ${plan.dana_nedeljno} dana nedeljno`),
    node('p', 'Tempo na dužim treninzima je okviran. Ako tempo više nije lagan i ne možeš da razgovaraš dok trčiš, uspori.', 'small'), stats, bar, node('p', logged.length >= 10 ? 'Značka · 10 evidentiranih aktivnosti' : logged.length ? 'Značka · Prva aktivnost' : 'Osvoji 10 XP po evidentiranoj aktivnosti.', 'small'), actions);
  const groups = Map.groupBy(plan.treninzi, item => item.nedelja);
  const currentWeek = Math.max(1, 1 + Math.floor(daysBetween(plan.pocetak, current) / 7));
  const weeks = [...groups].map(([week, rows]) => {
    const details = node('details');
    details.open = week === currentWeek || week === groups.keys().next().value && !groups.has(currentWeek);
    details.append(node('summary', `Nedelja ${week} · ${rows.filter(item => item.zavrsen).length}/${rows.length} evidentirano`));
    for (const item of rows) {
      const row = node('div', null, item.datum === current ? 'session today' : 'session');
      const info = node('div');
      info.append(node('strong', item.tip), node('p', `${formatDate(item.datum)}${item.plan_km ? ` · Plan ${km(item.plan_km)} km / ${item.trajanje} min` : ''}`, 'small'));
      if (item.tip === 'Dugo trčanje' && item.ciljni_tempo) {
        const seconds = item.ciljni_tempo;
        const pace = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
        info.append(node('p', `Ciljni tempo · ${pace} min/km`, 'small'));
      }
      if (item.zavrsen) {
        const actual = item.opcija === 'cucnjevi' ? 'Čučnjevi' : km(item.stvarno_km) + ' km';
        info.append(node('p', `Evidentirano · ${actual} / ${km(item.stvarno_min)} min`, 'small done'));
      }
      row.append(info);
      if (item.datum <= current) row.append(button(item.zavrsen ? 'Uredi zapis' : 'Unesi rezultat', () => record(plan, item, refresh), 'secondary'));
      details.append(row);
    }
    return details;
  });
  const schedule = node('div', null, 'schedule');
  schedule.append(node('h2', 'Raspored treninga'), ...weeks);
  target.replaceChildren(header, schedule);
}

async function myPlan() {
  const status = $('#plan-status');
  const target = $('#plan-content');
  const refresh = async () => {
    const plans = await api('/api/planovi');
    if (!plans.length) {
      status.replaceChildren(node('p', 'Još nemaš sačuvan plan.'), link('Napravi novi plan', '/novi-plan'));
      return;
    }
    const requested = new URLSearchParams(location.search).get('id');
    const selected = plans.find(item => String(item.id) === requested)
      ?? plans.find(item => item.datum_trke >= today()) ?? plans[0];
    const plan = await api(planURL(selected.id));
    drawPlan(target, plans, plan, refresh);
    target.hidden = false;
    status.hidden = true;
  };
  try {
    await refresh();
  } catch (error) {
    if (error.status === 401) status.replaceChildren(node('span', error.message + ' '), button('Prijava', openAccount));
    else status.textContent = error.message;
  }
}

const accountDialog = $('#account-dialog');

function openAccount() {
  if (!accountDialog.open) accountDialog.showModal();
}

function initializeAccount() {
  const error = $('#account-error');
  const trigger = $('#account-link');
  trigger.addEventListener('click', openAccount);
  $('#account-close').addEventListener('click', () => accountDialog.close());
  const showError = message => {
    error.textContent = message;
    error.hidden = false;
  };
  const attempt = (control, action) => async event => {
    event.preventDefault();
    error.hidden = true;
    control.disabled = true;
    try { await action(event.currentTarget); }
    catch (failure) {
      showError(failure.status ? failure.message : 'Veza sa serverom naloga nije dostupna. Pokušaj ponovo.');
    } finally { control.disabled = false; }
  };
  for (const [id, radnja] of [['#login-form', 'prijava'], ['#register-form', 'registracija']]) {
    const form = $(id);
    form.addEventListener('submit', attempt(form.querySelector('button'), async element => {
      await api('/api/profil', 'POST', { ...Object.fromEntries(new FormData(element)), radnja });
      location.reload();
    }));
  }
  const logout = $('#logout');
  logout.addEventListener('click', attempt(logout, async () => {
    await api('/api/profil', 'POST', { radnja: 'odjava' });
    location.reload();
  }));
  $('#account-forms').hidden = false;
  api('/api/profil').then(({ korisnicko_ime: name }) => {
    $('#account-forms').hidden = Boolean(name);
    $('#signed-in').hidden = !name;
    trigger.textContent = name || 'Nalog';
    if (name) $('#account-name').textContent = 'Prijavljen nalog: ' + name;
  }).catch(() => showError('Provera naloga trenutno nije dostupna.'));
  if (new URLSearchParams(location.search).get('panel') === 'profil') {
    history.replaceState(null, '', location.pathname);
    openAccount();
  }
}

initializeAccount();
const page = document.body.dataset.page;
if (page === 'home') home();
if (page === 'new') newPlan();
if (page === 'plan') myPlan();
