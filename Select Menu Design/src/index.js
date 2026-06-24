var selectField = document.getElementById("selectField");
var selectText = document.getElementById("selectText");
var options = document.getElementsByClassName("options");
var list = document.getElementById("list");
var arrow = document.getElementById("arrow");

selectField.onclick = function () {
    list.classList.toggle("hidden");
    arrow.classList.toggle("rotate-180");
}

for (option of options) {
    option.onclick = function () {
    selectText.innerHTML = this.textContent;
    list.classList.toggle("hidden");
    arrow.classList.toggle("rotate-180");
    }
}
