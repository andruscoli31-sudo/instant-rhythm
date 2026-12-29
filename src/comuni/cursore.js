// Riempie la barra di un cursore: 0% al valore minimo, 100% al massimo.
function riempi(r) {
  const min = +r.min, max = +r.max;
  r.style.setProperty("--f", (max > min ? (r.value - min) / (max - min) * 100 : 0) + "%");
}
