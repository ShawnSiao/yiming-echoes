// If WebGL 2 is unavailable, retain the actual game, timing and eight targets.
// The images and normalized strike points are captured from the live 3D scene.
const wide = [
  [389.7, 569.2],
  [679.9, 537.9],
  [483.8, 573.1],
  [759.3, 542.8],
  [940.5, 514],
  [1173.7, 486.5],
  [1009.5, 519],
  [1233.2, 491.1],
];
const tall = [
  [131.8, 354.5],
  [300.6, 339.5],
  [180.3, 359.5],
  [343.3, 344.6],
  [128.9, 657.3],
  [300.2, 641.5],
  [177.8, 659.2],
  [343.7, 643.1],
];
export function still(canvas, positionNote) {
  canvas.parentElement.classList.add('still');
  const resize = () => {
    const deck = document.querySelector('#concert');
    canvas.style.height = deck.hidden
      ? '100%'
      : Math.min(innerHeight, (innerHeight - deck.offsetHeight) * 1.22) + 'px';
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      portrait = w / h < 0.94;
    const points = portrait ? tall : wide;
    canvas.style.backgroundImage = portrait ? 'url(./lake-mobile.webp)' : 'url(./lake.webp)';
    canvas.style.backgroundSize = '100% 100%';
    points.forEach(([x, y], i) =>
      positionNote(i, (x * w) / (portrait ? 430 : 1600), (y * h) / (portrait ? 920 : 900)),
    );
  };
  resize();
  window.addEventListener('resize', resize);
  return { reframe: resize, hit() {}, celebrate() {}, chapter() {} };
}
