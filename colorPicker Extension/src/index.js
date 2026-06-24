const pickerBtn = document.getElementById("pickerBtn");
const hiddenPicker = document.getElementById("hiddenPicker");
const box = document.getElementById("colorBox");
const hex = document.getElementById("hex");


pickerBtn.addEventListener("click", () => {
  hiddenPicker.click();
});

hiddenPicker.addEventListener("input", () => {
  const color = hiddenPicker.value;
  box.style.backgroundColor = color;
  hex.textContent = color;
});