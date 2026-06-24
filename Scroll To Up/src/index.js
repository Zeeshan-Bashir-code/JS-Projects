let scrollupbtn = document.getElementById('scrollup');
let scrolldownbtn = document.getElementById('scrolldown');

// Scroll Up
scrollupbtn.addEventListener('click', () => {
  window.scrollBy({
    top: -300,
    behavior: "smooth"
  });
});

// Scroll Down
scrolldownbtn.addEventListener('click', () => {
  window.scrollBy({
    top: 300,
    behavior: "smooth"
  });
});



