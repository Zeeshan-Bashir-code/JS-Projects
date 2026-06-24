const canvas = document.getElementById("starCanvas");
const starctx = canvas.getContext("2d");

const cx = 150;   
const cy = 150;   
const outerRadius = 100;
const innerRadius = 45;

starctx.beginPath();

for (let i = 0; i < 10; i++) {
  const angle = (Math.PI / 5) * i - Math.PI / 2;
  const radius = i % 2 === 0 ? outerRadius : innerRadius;

  const x = cx + radius * Math.cos(angle);
  const y = cy + radius * Math.sin(angle);

  if (i === 0) starctx.moveTo(x, y);
  else starctx.lineTo(x, y);
}

starctx.closePath();


starctx.fillStyle = "black";
starctx.fill();

starctx.lineWidth = 3;
starctx.strokeStyle = "black";
starctx.stroke();


