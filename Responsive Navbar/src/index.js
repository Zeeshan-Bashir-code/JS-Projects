  const openBtn = document.getElementById("openBtn");
  const closeBtn = document.getElementById("closeBtn");
  const overlay = document.getElementById("overlay");

  openBtn.onclick = () => overlay.classList.remove("hidden");
  closeBtn.onclick = () => overlay.classList.add("hidden");



  const modalBtn = document.getElementById("modalBtn");
  const modal = document.getElementById("modal");
  const modalcloseBtn = document.getElementById("modalcloseBtn");

  modalBtn.addEventListener('click', ()=>{
    modal.classList.add('flex');
    modal.classList.remove('hidden');
  })

  modalcloseBtn.addEventListener("click", ()=>{
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  })




