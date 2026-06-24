const date = document.getElementById("date");
const day = document.getElementById("day");
const month = document.getElementById("month");
const year = document.getElementById("year");

const time = document.getElementById("time");
const timeperiodIndicator = document.getElementById("timeperiodIndicator");

function updateClock() {
  const today = new Date();

  const weekDays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const allMonths = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  // Date
  date.innerHTML = String(today.getDate()).padStart(2, "0");
  day.innerHTML = weekDays[today.getDay()];
  month.innerHTML = allMonths[today.getMonth()];
  year.innerHTML = today.getFullYear();

  // Time
  let hours = String(today.getHours()).padStart(2, "0");
  let minutes = String(today.getMinutes()).padStart(2, "0");
  let seconds = String(today.getSeconds()).padStart(2, "0");

  let period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;

  time.innerHTML = `${hours}:${minutes}:${seconds}`;
  timeperiodIndicator.innerHTML = period;
}

// Initial call
updateClock();

// Update every second
setInterval(updateClock, 1000);
