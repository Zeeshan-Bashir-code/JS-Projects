const countnum = document.getElementById('count');
let count = 0;

document.getElementById('decrease').addEventListener('click', () => update(--count));
document.getElementById('reset').addEventListener('click', () => update(count = 0));
document.getElementById('increase').addEventListener('click', () => update(count++));

function update(val) {
  countnum.textContent = val;

  countnum.classList.remove('text-green-500', 'text-red-500');
  if (val > 0) countnum.classList.add('text-green-500');
  else if (val < 0) countnum.classList.add('text-red-500');
}