const input = document.getElementById('valueInput');
const result = document.getElementById('result');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');

const toMeters = {
  cm: v => v / 100,
  m:  v => v,
  in: v => v * 0.0254,
  ft: v => v * 0.3048
};

const fromMeters = {
  cm: v => v * 100,
  m:  v => v,
  in: v => v / 0.0254,
  ft: v => v / 0.3048
};

function getPair() {
  const r = document.querySelector('input[name="pair"]:checked');
  return r ? r.value.split('-') : null; 
}

function convert() {
  const val = parseFloat(input.value);
  if (isNaN(val)) {
    result.textContent = 'Please enter a number.';
    return;
  }

  const pair = getPair();
  if (!pair) {
    result.textContent = 'Select a conversion (radio button).';
    return;
  }

  const [from, to] = pair;
  const meters = toMeters[from](val);
  const out = fromMeters[to](meters);
  result.textContent = `${val.toFixed(2)} ${from} = ${out.toFixed(2)} ${to}`;
}

convertBtn.addEventListener('click', convert);
clearBtn.addEventListener('click', () => {
  input.value = '0.00';
  result.textContent = '';
  document.querySelectorAll('input[name="pair"]').forEach(r => (r.checked = false));
});

input.addEventListener('keydown', e => {
  if (e.key === 'Enter') convert();
});
