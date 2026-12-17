(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const filters = byId('filters');
  const search = byId('search');
  const weapon = byId('weapon');
  const reset = byId('clear');
  const refresh = byId('refresh');
  const table = byId('rankings');
  const rows = table.tBodies[0];
  const count = byId('count');
  const updated = byId('updated');
  const warning = byId('warning');
  const integers = new Intl.NumberFormat('en');
  const dates = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
  });
  let entries = null;

  function parseSnapshot(text) {
    // Preserve 64-bit XP where the browser exposes the original number token.
    const data = JSON.parse(text, (key, value, context) =>
      key === 'xp' && !Number.isSafeInteger(value) && /^\d+$/.test(context?.source)
        ? BigInt(context.source) : value
    );
    if (data?.version !== 1 || typeof data.server !== 'string' || !data.server.trim() ||
        typeof data.updatedUtc !== 'string' || !Number.isFinite(Date.parse(data.updatedUtc)) ||
        !Array.isArray(data.rows)) {
      throw new Error('Invalid leaderboard');
    }

    // Reject a broken snapshot as a whole. Dropping rows would change server ranks.
    return {
      server: data.server.trim(),
      date: new Date(data.updatedUtc),
      entries: data.rows.map((row, index) => {
        if (![row.character, row.account, row.weapon].every(value => typeof value === 'string') ||
            !Number.isSafeInteger(row.level) || row.level < 0 ||
            !(Number.isSafeInteger(row.xp) || typeof row.xp === 'bigint') || row.xp < 0 ||
            typeof row.fallen !== 'boolean') {
          throw new Error('Invalid ranking');
        }
        return {
          rank: index + 1,
          character: row.character.trim() || '—',
          account: row.account.trim() || '—',
          level: integers.format(row.level),
          xp: integers.format(row.xp),
          weapon: row.weapon.trim() || '—',
          status: row.fallen ? 'Fallen' : 'Living'
        };
      })
    };
  }

  function addCell(tr, type, value, label) {
    const isName = type === 'character';
    const cell = document.createElement(isName ? 'th' : 'td');
    if (isName) cell.scope = 'row';
    cell.setAttribute('role', isName ? 'rowheader' : 'cell');
    cell.className = type;
    if (label) {
      const tag = document.createElement('span');
      tag.className = 'mobile-label';
      tag.setAttribute('aria-hidden', 'true');
      tag.textContent = label;
      cell.append(tag);
    }
    const content = document.createElement('bdi');
    content.textContent = value;
    cell.append(content);
    tr.append(cell);
  }

  function addRow(entry) {
    const tr = document.createElement('tr');
    tr.setAttribute('role', 'row');
    tr.dataset.rank = entry.rank;
    tr.className = entry.status.toLowerCase();
    addCell(tr, 'rank', entry.rank);
    addCell(tr, 'character', entry.character);
    addCell(tr, 'account', entry.account, 'Account');
    addCell(tr, 'level', entry.level, 'LVL');
    addCell(tr, 'xp', entry.xp, 'XP');
    addCell(tr, 'armament', entry.weapon, 'Weapon');
    addCell(tr, 'status', entry.status);
    return tr;
  }

  function empty(title, detail) {
    table.hidden = true;
    byId('message').textContent = title;
    byId('hint').textContent = detail;
    byId('empty').hidden = false;
  }

  function render() {
    if (!entries) return;
    const query = search.value.trim().toLowerCase();
    const status = filters.querySelector('input:checked').value;
    const filtered = Boolean(query || weapon.value || status !== 'all');
    reset.disabled = !filtered;
    const matches = entries.filter(entry =>
      (!query || entry.character.toLowerCase().includes(query) || entry.account.toLowerCase().includes(query)) &&
      (!weapon.value || entry.weapon === weapon.value) &&
      (status === 'all' || entry.status.toLowerCase() === status)
    );
    count.textContent = (filtered ? matches.length + ' of ' : '') +
      entries.length + (entries.length === 1 ? ' character' : ' characters');
    rows.replaceChildren(...matches.map(addRow));

    if (!entries.length) {
      empty('No rankings yet', 'This server has no ranked characters.');
    } else if (!matches.length) {
      empty('No matching characters', 'Try a different name or reset the filters.');
    } else {
      byId('empty').hidden = true;
      table.hidden = false;
    }
  }

  function showSnapshot(data) {
    entries = data.entries;
    byId('server').textContent = data.server + ' server';
    updated.dateTime = data.date.toISOString();
    updated.textContent = dates.format(data.date) + ' UTC';
    updated.parentElement.hidden = false;
    const selection = weapon.value;
    const weapons = [...new Set(entries.map(row => row.weapon))].sort((a, b) => a.localeCompare(b));
    weapon.replaceChildren(new Option('All weapons', ''), ...weapons.map(name => new Option(name, name)));
    if (weapons.includes(selection)) weapon.value = selection;
    filters.hidden = !entries.length;
    render();
  }

  async function load() {
    if (refresh.getAttribute('aria-disabled') === 'true') return;
    refresh.hidden = false;
    refresh.setAttribute('aria-disabled', 'true');
    warning.hidden = true;
    if (!entries) count.textContent = 'Loading rankings…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('leaderboard.json', {
        cache: 'no-cache', mode: 'same-origin', credentials: 'omit',
        redirect: 'error', signal: controller.signal
      });
      if (!entries && response.status === 404) {
        count.textContent = 'Server standings';
        empty('No rankings published yet', 'Check back after the first server update.');
        return;
      }
      if (!response.ok) throw new Error('Unavailable');
      showSnapshot(parseSnapshot(await response.text()));
    } catch {
      if (entries) {
        warning.textContent = 'Could not refresh rankings. The last update is still shown.';
        warning.hidden = false;
      } else {
        count.textContent = 'Server standings';
        empty('Rankings unavailable', 'Use the refresh button to try again.');
      }
    } finally {
      clearTimeout(timer);
      refresh.removeAttribute('aria-disabled');
    }
  }

  search.addEventListener('input', render);
  filters.addEventListener('change', event => {
    if (event.target !== search) render();
  });
  reset.addEventListener('click', () => {
    search.value = '';
    weapon.value = '';
    filters.querySelector('input[name="status"][value="all"]').checked = true;
    search.focus();
    render();
  });
  refresh.addEventListener('click', load);
  load();
})();
