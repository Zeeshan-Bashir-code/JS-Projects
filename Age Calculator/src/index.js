const userInput = document.getElementById("date");
const result = document.getElementById("result");

// prevent future dates
userInput.max = new Date().toISOString().slice(0, 10);

function calculateAge() {
  const birthDate = new Date(userInput.value);
  const today = new Date();

  const diff = new Date(today - birthDate); 

  const years = diff.getUTCFullYear() - 1970;
  const months = diff.getUTCMonth();
  const days = diff.getUTCDate() - 1;

  result.innerHTML = `
    You are <span>${years}</span> years,
    <span>${months}</span> months and
    <span>${days}</span> days old
  `;
}

