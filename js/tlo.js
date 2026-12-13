// Tło canvas — cząsteczki czerwone i białe, wolny dryf
// Wyłączone przy prefers-reduced-motion, wstrzymane gdy karta ukryta
export function uruchomTlo() {
  const prefersReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduce) return;

  const canvas = document.getElementById("tlo");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let width, height;
  let animId;
  let widoczne = true;

  const czastki = [];
  const LICZBA_CZASTEK = 50;

  function resize() {
    width = canvas.width = canvas.parentElement ? canvas.parentElement.clientWidth : window.innerWidth;
    height = canvas.height = canvas.parentElement ? canvas.parentElement.clientHeight : window.innerHeight;
  }

  class Czastka {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.vx = (Math.random() - 0.5) * 0.25;
      this.vy = (Math.random() - 0.5) * 0.25;
      this.czerwona = Math.random() > 0.5;
      this.promien = Math.random() * 2 + 1;
      this.alpha = Math.random() * 0.6 + 0.1;
    }

    aktualizuj() {
      this.x += this.vx;
      this.y += this.vy;

      if (this.x < 0) this.x = width;
      if (this.x > width) this.x = 0;
      if (this.y < 0) this.y = height;
      if (this.y > height) this.y = 0;
    }

    rysuj() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.promien, 0, Math.PI * 2);
      ctx.fillStyle = this.czerwona ? "rgba(255, 31, 61, " + this.alpha + ")" : "rgba(244, 246, 251, " + this.alpha + ")";
      ctx.fill();
    }
  }

  for (let i = 0; i < LICZBA_CZASTEK; i++) czastki.push(new Czastka());

  function animuj() {
    if (!widoczne) {
      animId = requestAnimationFrame(animuj);
      return;
    }

    resize();
    ctx.clearRect(0, 0, width, height);

    for (const cz of czastki) {
      cz.aktualizuj();
      cz.rysuj();
    }

    animId = requestAnimationFrame(animuj);
  }

  function naWidocznosc() {
    widoczne = document.visibilityState === "visible";
  }

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", naWidocznosc);

  resize();
  animuj();
}