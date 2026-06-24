let signUp = document.getElementById("signupBtn");
let signIn = document.getElementById("signinBtn");
let nameArea = document.getElementById("nameField");
let title = document.getElementById("title");

signIn.onclick = function() {
    nameArea.style.maxHeight= "0";
    title.innerHTML = "Sign-In";
    signIn.classList.remove("disable");
    signUp.classList.add("disable");
}
signUp.onclick = function() {
    nameArea.style.maxHeight = "65px";
    title.innerHTML = "Sign-Up";
    signUp.classList.remove("disable");
    signIn.classList.add("disable");
}