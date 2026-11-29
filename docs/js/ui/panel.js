const CLASS = { AL: 'buy', SAT: 'sell' };

export function renderResults(table, rows) {
  table.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    for (const [text, cls] of [[r.label, ''], [r.value, 'n'], [r.signal, CLASS[r.signal] || 'n']]) {
      const td = document.createElement('td');
      td.textContent = text;
      td.className = cls;
      tr.append(td);
    }
    return tr;
  }));
}
