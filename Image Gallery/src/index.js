const gallery = document.getElementById('gallery');
const backBtn = document.getElementById('backBtn');
const nextBtn = document.getElementById('nextBtn');

// Next button: scroll right
nextBtn.onclick = function() {
  gallery.scrollLeft += 340;
}

// Back button: scroll left
backBtn.onclick = function() {
  gallery.scrollLeft -= 340;
}

