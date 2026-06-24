let background = document.getElementById('background');
let btn = document.getElementById('btn');
let sun = document.getElementById('sun');
let moon = document.getElementById('moon');

let isLight = true;

btn.addEventListener("click", () => {
  isLight = !isLight;

  if (isLight) {

    background.style.backgroundColor = "skyblue";
    btn.style.backgroundColor = "black";
    sun.style.display = "none";
    moon.style.display = "block";
  }
  else {
    background.style.backgroundColor = "black";
    btn.style.backgroundColor = "white";
    sun.style.display = "block";
    moon.style.display = "none";
  }

});
