// Create ticks around clock
(function createTicks() {
  const ticksContainer = document.getElementById('ticks');
  ticksContainer.className = 'absolute left-0 top-0 w-full h-full';

  for (let i = 0; i < 60; i++) {
    const angle = i * 6;
    const isHour = i % 5 === 0;
    const tick = document.createElement('div');
  }
})();

// Clock movement
(function runClock() {
  const hourEl = document.getElementById('hour');
  const minuteEl = document.getElementById('minute');
  const secondEl = document.getElementById('second');

  function update() {
    const now = new Date();
    const ms = now.getMilliseconds();
    const s = now.getSeconds();
    const m = now.getMinutes();
    const h = now.getHours();

    // Smooth second hand
    const secondsAngle = (s + ms / 1000) * 6;

    // Smooth minute hand (no jerk)
    const minutesAngle = (m * 60 + s + ms / 1000) * 0.1;

    // Smooth hour hand
    const hoursAngle = ((h % 12) * 60 + m + s / 60) * 0.5;

    hourEl.style.transform = `translate(-50%, -100%) rotate(${hoursAngle}deg)`;
    minuteEl.style.transform = `translate(-50%, -100%) rotate(${minutesAngle}deg)`;
    secondEl.style.transform = `translate(-50%, -100%) rotate(${secondsAngle}deg)`;

    requestAnimationFrame(update);
  }

  update();
})();


