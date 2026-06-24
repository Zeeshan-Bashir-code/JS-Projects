let inputfield = document.getElementById("inputfield");
let wordscount = document.getElementById("wordscount");
let characterscount = document.getElementById("characterscount");
let btn = document.getElementById("btn");

btn.addEventListener("click", () => {

  let textEntered = inputfield.value;

  // CHARACTER COUNT (using loop)
  let charCount = 0;
  for (let i = 0; i < textEntered.length; i++) {
    if (textEntered[i] !== " ") {
      charCount++;
    }
  }

  // WORD COUNT (using loop)
  let wordCount = 0;
  let inWord = false;

  for (let i = 0; i < textEntered.length; i++) {
    if (textEntered[i] !== " " && !inWord) {
      wordCount++;
      inWord = true;
    } 
    if (textEntered[i] === " ") {
      inWord = false;
    }
  }

  wordscount.innerText = wordCount;
  characterscount.innerText = charCount;
  
});
