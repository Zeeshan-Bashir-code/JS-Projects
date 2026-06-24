const form = document.getElementById("form");

const userError = document.getElementById("userError");
const emailError = document.getElementById("emailError");
const passwordError = document.getElementById("passwordError");
const confirmpasswordError = document.getElementById("confirmpasswordError");

// Regex
const userRegax = /^[A-Za-z]+( [A-Za-z]+)*$/;
const emailRegax = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const passwordRegax = /^(?=.*[a-zA-Z])(?=.*\d)[A-Za-z\d]{8,}$/;

form.addEventListener("submit", function (e) {
  e.preventDefault();

  // Clear previous errors
  userError.textContent = "";
  emailError.textContent = "";
  passwordError.textContent = "";
  confirmpasswordError.textContent = "";

  const userName = document.getElementById("userName").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  let isValid = true;

  // Username
  if (!userName) {
    userError.textContent = "! Enter your username";
    isValid = false;
  } else if (!userRegax.test(userName)) {
    userError.textContent = "! Invalid username";
    isValid = false;
  }

  // Email
  if (!email) {
    emailError.textContent = "! Enter your email";
    isValid = false;
  } else if (!emailRegax.test(email)) {
    emailError.textContent = "! Invalid email";
    isValid = false;
  }

  // Password
  if (!password) {
    passwordError.textContent = "! Enter your password";
    isValid = false;
  } else if (!passwordRegax.test(password)) {
    passwordError.textContent =
      "! Password must be 8+ chars, number & special char";
    isValid = false;
  }

  // Confirm password
  if (password !== confirmPassword) {
    confirmpasswordError.textContent = "! Passwords do not match";
    isValid = false;
  }

  if (isValid) {
    const userData = {
      userName,
      email,
      password,
    };

    localStorage.setItem("userData", JSON.stringify(userData));

    alert("Registration successful! Data saved in localStorage.");

    form.reset();
  }
});
