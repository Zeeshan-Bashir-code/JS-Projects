const slider = document.getElementById('slider');
const next = document.getElementById('next');
const prev = document.getElementById('prev');

let index = 0; 

next.addEventListener('click', () => {
  index++; 
  if (index >= slider.children.length) index = 0; 
  slider.style.transform = `translateX(-${index * 100}%)`;
});

prev.addEventListener('click', () => {
  index--; 
  if (index < 0) index = slider.children.length - 1; 
  slider.style.transform = `translateX(-${index * 100}%)`;
});


