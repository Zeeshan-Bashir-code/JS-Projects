const apiKey = "0091ce0aa694335744a47894e97c2cb1";
const apiUrl = "https://api.openweathermap.org/data/2.5/weather";

// Elements
const searchInput = document.querySelector("input");
const searchBtn = document.querySelector("button");

const temperature = document.getElementById("temperature");
const locationName = document.getElementById("location");
const humidity = document.getElementById("humidity-percent");
const windSpeed = document.getElementById("wind-speed");

// Images
const cloudsImg = document.getElementById("clouds-img");
const cloudyImg = document.getElementById("cloudy-img");
const rainyImg = document.getElementById("rainy-img");
const sunImg = document.getElementById("sun-img");
const sunsetImg = document.getElementById("sunset-img");

function hideAllImages() {
  [cloudsImg, cloudyImg, rainyImg, sunImg, sunsetImg].forEach((img) =>
    img.classList.add("hidden"),
  );
}

async function getWeather(city) {
  if (!city) return;

  try {
    const response = await fetch(
      `${apiUrl}?q=${city}&units=metric&appid=${apiKey}`,
    );

    if (!response.ok) {
      alert("City not found");
      return;
    }

    const data = await response.json();

    temperature.innerText = Math.round(data.main.temp) + "°C";
    locationName.innerText = data.name;
    humidity.innerText = data.main.humidity + "%";
    windSpeed.innerText = Math.round(data.wind.speed) + " km/h";

    hideAllImages();

    const condition = data.weather[0].main;

    if (condition === "Clouds") cloudsImg.classList.remove("hidden");
    else if (condition === "Rain" || condition === "Drizzle")
      rainyImg.classList.remove("hidden");
    else if (condition === "Clear") sunImg.classList.remove("hidden");
    else if (condition === "Mist" || condition === "Haze")
      cloudyImg.classList.remove("hidden");
    else sunsetImg.classList.remove("hidden");
  } catch (error) {
    console.error(error);
  }
}

// Events
searchBtn.addEventListener("click", () => {
  getWeather(searchInput.value.trim());
});

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    getWeather(searchInput.value.trim());
  }
});

// DEFAULT CITY ON LOAD
const defaultCity = "Sargodha";
searchInput.value = defaultCity;
getWeather(defaultCity);
