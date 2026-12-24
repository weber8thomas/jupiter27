// Préversion privée seulement. La visionneuse n'ouvre pas une page depuis une autre :
// chaque page demande donc au cadre qui la contient de le faire.
{
  const ici = document.currentScript.dataset.page;
  const dire = (message) => parent.postMessage({ carnet: message, page: ici + location.hash }, '*');
  const interne = (lien) => lien && !/^[a-z]+:/i.test(lien.getAttribute('href') ?? '') && !lien.getAttribute('href').startsWith('#');
  window.addEventListener(
    'click',
    (e) => {
      const lien = e.target.closest?.('a[href]');
      if (/^https:/i.test(lien?.getAttribute('href') ?? '') && !e.button) {
        // Une page contenue dans une autre n'a pas le droit d'ouvrir un onglet : le cadre le fait.
        e.preventDefault();
        e.stopImmediatePropagation();
        parent.postMessage({ carnet: 'lien', page: lien.href }, '*');
        return;
      }
      if (!interne(lien) || e.button || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const cible = new URL(lien.getAttribute('href'), `http://x/${ici}`);
      parent.postMessage({ carnet: 'aller', page: cible.pathname.slice(1) + cible.hash }, '*');
    },
    true,
  );
  const remplacer = history.replaceState.bind(history);
  history.replaceState = (...a) => {
    remplacer(...a);
    dire('ici');
  };
  window.addEventListener('hashchange', () => dire('ici'));
}
