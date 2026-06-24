const tabBtns = document.querySelectorAll(".tabBtn");
const tabContents = document.querySelectorAll(".tabContent");

  tabBtns.forEach((btn, index) => {
    btn.addEventListener("click", () => {

      tabBtns.forEach((b) => {
        b.classList.remove("bg-white", "border", "border-s-gray-800");
        b.classList.add("bg-gray-200");
      });

      tabContents.forEach((content) => {
        content.classList.add("hidden");
      });

      btn.classList.remove("bg-gray-200");
      btn.classList.add("bg-white", "border", "border-s-gray-800");

      tabContents[index].classList.remove("hidden");
    });
  });

