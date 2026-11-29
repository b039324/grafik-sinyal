import { KINDS, OPS } from '../core/rules.js';

export function parseNumbers(text) {
  const parts = text.split(/[\s,;/]+/).filter(Boolean).map(Number);
  return parts.length && parts.every((n) => Number.isInteger(n) && n > 0 && n <= 1000) ? parts : null;
}

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const select = (options, value) => {
  const s = el('select', {}, ...Object.entries(options).map(([v, label]) => el('option', { value: v, textContent: label })));
  s.value = value;
  return s;
};
const num = (value, placeholder) => el('input', { type: 'number', step: 'any', value: value ?? '', placeholder, className: 'num' });

function operandFields(operand) {
  const kind = select(KINDS, operand.kind);
  const param = num(operand.param, 'periyot');
  const value = num(operand.value, 'sayı');
  const multiplier = num(operand.multiplier, '× çarpan');
  const sync = () => {
    param.hidden = !['ema', 'sma', 'rsi', 'volumeAvg'].includes(kind.value);
    value.hidden = kind.value !== 'number';
    multiplier.hidden = kind.value === 'number';
  };
  kind.onchange = sync;
  sync();
  const read = () => {
    const out = { kind: kind.value };
    if (!param.hidden && param.value) out.param = Number(param.value);
    if (!multiplier.hidden && multiplier.value) out.multiplier = Number(multiplier.value);
    if (kind.value === 'number') out.value = value.value === '' ? NaN : Number(value.value);
    const badParam = out.param !== undefined && !(Number.isInteger(out.param) && out.param > 0);
    const needsParam = ['ema', 'sma'].includes(out.kind) && !out.param;
    if (badParam || needsParam || (out.kind === 'number' && !Number.isFinite(out.value)) || (out.multiplier !== undefined && !(out.multiplier > 0))) return null;
    return out;
  };
  return { nodes: [multiplier, kind, param, value], read };
}

// Kuralları düzenler; onSave yalnız tüm satırlar geçerliyse çağrılır.
export function ruleEditor(root, rules, onSave) {
  const error = el('p', { className: 'error' });
  const groups = {};
  const groupNode = (key, title) => {
    const list = el('div');
    const rows = (groups[key] = new Set());
    const add = (c = { left: { kind: 'rsi' }, op: '<', right: { kind: 'number', value: key === 'buy' ? 40 : 65 } }) => {
      const left = operandFields(c.left);
      const op = select(OPS, c.op);
      const right = operandFields(c.right);
      const remove = el('button', { type: 'button', textContent: 'Sil' });
      const line = el('div', { className: 'cond' }, ...left.nodes, op, ...right.nodes, remove);
      const row = { read: () => ({ left: left.read(), op: op.value, right: right.read() }) };
      remove.onclick = () => { rows.delete(row); line.remove(); };
      rows.add(row);
      list.append(line);
    };
    rules[key].forEach(add);
    return el('div', {}, el('h4', { textContent: title }), list, el('button', { type: 'button', textContent: '+ koşul (ve)', onclick: () => add() }));
  };
  const save = el('button', { type: 'button', textContent: 'Kuralı kaydet', className: 'primary' });
  save.onclick = () => {
    const next = { buy: [...groups.buy].map((r) => r.read()), sell: [...groups.sell].map((r) => r.read()) };
    const ok = [...next.buy, ...next.sell].every((c) => c.left && c.right);
    error.textContent = ok ? '' : 'Eksik veya geçersiz değer var.';
    if (ok) onSave(next);
  };
  root.replaceChildren(groupNode('buy', 'AL kuralı'), groupNode('sell', 'SAT kuralı'), error, save);
}
