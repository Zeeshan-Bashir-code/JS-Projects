const hexagon = document.getElementById("hexagonCanvas");
const ctxHexagon = hexagon.getContext("2d");

const size = 100;             
const centerX = 150;            
const centerY = 150;

ctxHexagon.beginPath();

for (let i = 0; i < 6; i++) {
  const angle = (Math.PI / 3) * i - Math.PI / 2;
  const x = centerX + size * Math.cos(angle);
  const y = centerY + size * Math.sin(angle);

  if (i === 0) ctxHexagon.moveTo(x, y);
  else ctxHexagon.lineTo(x, y);
}

ctxHexagon.closePath();

ctxHexagon.fillStyle = "#82d8e5";  
ctxHexagon.fill();


ctxHexagon.lineWidth = 4;
ctxHexagon.strokeStyle = "#000";
ctxHexagon.stroke();


