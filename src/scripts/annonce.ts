let minuterie: ReturnType<typeof setTimeout> | undefined;

/** Un court message en bas de l'écran, lu aussi par les lecteurs d'écran. */
export function annoncer(texte: string) {
  const zone = document.getElementById('annonce');
  if (!zone) return;
  clearTimeout(minuterie);
  zone.textContent = texte;
  minuterie = setTimeout(() => (zone.textContent = ''), 6000);
}
