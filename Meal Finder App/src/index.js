const input = document.getElementById("searchInput");
const meals = document.getElementById("meals");
const title = document.getElementById("resultTitle");

async function loadMeals(url, text) {
  
  const data = await fetch(url).then(r => r.json());

  title.innerText = text;
  title.classList.remove("hidden");
  meals.innerHTML = "";

  if (!data.meals) {
    meals.innerText = "No meals found...";
    return;
  }

  for (let meal of data.meals) {
    meals.innerHTML += `
      <div class="w-64 h-64 border-4 border-white rounded-lg overflow-hidden">
        <img src="${meal.strMealThumb}" class="w-full h-full object-cover">
      </div>`;
  }
}

searchBtn.onclick = () =>
  input.value &&
  loadMeals(
    "https://www.themealdb.com/api/json/v1/1/search.php?s=" + input.value,
    "Search results for '" + input.value + "':"
  );

randomBtn.onclick = () =>
  loadMeals(
    "https://www.themealdb.com/api/json/v1/1/random.php",
    "Random Meal:"
  );

input.onkeydown = e => e.key === "Enter" && searchBtn.click();
