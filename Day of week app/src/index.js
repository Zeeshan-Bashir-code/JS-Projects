  let day = document.getElementById("day");
  let monthDate = document.getElementById("monthDate");
  let year = document.getElementById("year");
  let button = document.querySelector("button");

  function setDate() {
    const today = new Date();

    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    day.textContent = days[today.getDay()] + ",";
    monthDate.textContent = `${months[today.getMonth()]} ${today.getDate()},`;
    year.textContent = today.getFullYear();
  }

  setDate();

  button.addEventListener("click", setDate);



