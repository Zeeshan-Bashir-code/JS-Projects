let num1 = document.getElementById("num1");
let num2 = document.getElementById("num2");
let userinput = document.getElementById("userinput");
let answer = document.getElementById("answer");
let btn = document.getElementById("btn");

function generateNumbers() {
  num1.textContent = Math.floor(Math.random() * 100) + 1;
  num2.textContent = Math.floor(Math.random() * 100) + 1;
}

generateNumbers();

btn.addEventListener("click", () => {
  let sum = Number(num1.textContent) + Number(num2.textContent);
  let userAnswer = Number(userinput.value);

  if (userAnswer === sum) {
    answer.textContent = "Correct Answer";
  } else {
    answer.textContent = "Incorrect Answer";
  }

  userinput.value = "";
  generateNumbers();
});



