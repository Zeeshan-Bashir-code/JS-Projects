let userinput = document.getElementById("userinput");
let submitBtn = document.getElementById("submitBtn");
let hintBtn = document.getElementById("hintBtn");
let startBtn = document.getElementById("startBtn");
let remainingGuesses = document.getElementById("remainingGuesses");

let randomNumber = Math.floor(Math.random() * 100) + 1;
let guesses = 5;

// submit guess
submitBtn.addEventListener("click", () => {

  if (guesses === 0) return;

  let value = Number(userinput.value);
  
  if (!value) return;

  guesses--;
  remainingGuesses.textContent = guesses;

  if (value === randomNumber) {
    alert("Correct!");
    guesses = 0;
  } else if (guesses === 0) {
    alert("Game Over! Number was " + randomNumber);
  } else {
    alert(value > randomNumber ? "Too high" : "Too low");
  }

  userinput.value = "";
});

// hint button
hintBtn.addEventListener("click", () => {
  let value = Number(userinput.value);

  if (value < randomNumber) {
    alert("Hint: Try a higher number");
  } else{
    alert("Hint: Try a lower number");
  } 

});

// start over
startBtn.addEventListener("click", () => {

  randomNumber = Math.floor(Math.random() * 100) + 1;
  remainingGuesses.textContent = 5;
  userinput.value = "";

});
