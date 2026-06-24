  const cards = document.querySelectorAll(".card"); 
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");

  let current = 0;

  function update() {
    cards.forEach((card, i) => {
      card.classList.toggle("hidden", i !== current);
    });
  }

  nextBtn.addEventListener("click", () => {
    current = (current + 1) % cards.length;
    update();
  });

  prevBtn.addEventListener("click", () => {
    current = (current - 1 + cards.length) % cards.length;
    update();
  });

  update();