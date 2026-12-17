// Le site d'Argo : la barre qui bat, les scènes cadrées comme dans la vidéo, et le reste de la page.
(() => {
  const A = window.ARGO;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ECRAN = { w: A.ecran[0], h: A.ecran[1] };

  // Les titres : chaque mot dans sa boîte, pour qu'ils montent du flou l'un après l'autre.
  for (const titre of $$('[data-titre]')) {
    let i = 0;
    const coupe = (noeud) => {
      for (const n of [...noeud.childNodes]) {
        if (n.nodeType === Node.ELEMENT_NODE) { coupe(n); continue; }
        if (n.nodeType !== Node.TEXT_NODE) continue;
        const frag = document.createDocumentFragment();
        for (const m of n.textContent.split(/([ \t\n]+)/)) {
          if (!m) continue;
          if (/^[ \t\n]+$/.test(m)) { frag.append(m); continue; }
          const mot = document.createElement('span');
          mot.className = 'mot';
          mot.style.setProperty('--i', i++);
          mot.textContent = m;
          frag.append(mot);
        }
        n.replaceWith(frag);
      }
    };
    coupe(titre);
  }
  $$('.galerie figure').forEach((f, i) => f.style.setProperty('--i', i));

  // Les entrées : une pièce arrive quand elle entre à l'écran, une seule fois.
  const entree = new IntersectionObserver((vus) => {
    for (const v of vus) {
      if (!v.isIntersecting) continue;
      v.target.classList.add('vu');
      v.target.dispatchEvent(new Event('vu'));
      entree.unobserve(v.target);
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  for (const el of $$('[data-titre], [data-entree], [data-mur]')) entree.observe(el);

  // L'en-tête en verre dès qu'on descend ; la fleur avance doucement, et un voile se pose sous le texte.
  const haut = $('[data-haut]');
  const fond = $('.fond');
  const voile = $('.voile');
  let prevu = false;
  const defile = () => {
    prevu = false;
    const y = scrollY;
    const h = innerHeight;
    haut.classList.toggle('descendu', y > 8);
    voile.style.opacity = Math.min(1, 0.12 + (y / h) * 0.95).toFixed(3);
    if (!calme) {
      const p = Math.min(1, y / Math.max(1, document.documentElement.scrollHeight - h));
      fond.style.transform = `translate3d(0, ${(-p * 4).toFixed(2)}%, 0) scale(${(1 + p * 0.12).toFixed(4)})`;
    }
  };
  addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(defile); } }, { passive: true });
  addEventListener('resize', defile);
  defile();

  // Un seul son à la fois : la vidéo de l'ouverture ou la barre qui bat.
  let coupeFilm = () => {};
  let coupeBarre = () => {};

  // La vidéo de l'ouverture : elle démarre toute seule sans le son (les navigateurs l'exigent) ; « Mettre le son » la
  // reprend du début, avec la musique. Rien ne démarre seul si l'animation est réduite ou les données économisées.
  const film = $('[data-film]');
  const sonFilm = $('[data-son-film]');
  const seule = !calme && !(navigator.connection && navigator.connection.saveData);
  const majFilm = () => sonFilm.setAttribute('aria-pressed', String(!film.muted));
  coupeFilm = () => { if (!film.muted) { film.muted = true; film.loop = true; majFilm(); } };
  if (seule) { film.preload = 'auto'; film.play().catch(() => {}); }
  sonFilm.addEventListener('click', () => {
    if (film.muted) {
      coupeBarre();
      film.currentTime = 0;
      film.muted = false;
      film.loop = false;
      film.play().catch(() => {});
    } else {
      film.muted = true;
      film.loop = true;
    }
    majFilm();
  });
  film.addEventListener('volumechange', () => { if (!film.muted) coupeBarre(); majFilm(); });
  film.addEventListener('ended', () => {
    film.muted = true;
    film.loop = true;
    film.currentTime = 0;
    if (seule) film.play().catch(() => {});
    majFilm();
  });
  let reprendre = false;
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { reprendre = !film.paused; film.pause(); }
    else if (reprendre) film.play().catch(() => {});
  }, { threshold: 0.1 }).observe(film);

  // La barre qui bat, en tête de « La barre ». Le VP9 transparent passe dans Chrome, Edge et Firefox ; ailleurs, la barre fixe.
  const scene = $('[data-scene]');
  const video = $('video', scene);
  const fixe = $('.barre-fixe', scene);
  const son = $('[data-son]');
  const R = A.rythme;
  const pc = (v, base) => `${((v / base) * 100).toFixed(4)}%`;
  const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  if (safari || video.canPlayType('video/webm; codecs="vp09.00.10.08"') === '') {
    video.remove();
    son.hidden = true;
  } else {
    fixe.hidden = true;
    if (calme) { video.autoplay = false; video.pause(); }
    coupeBarre = () => {
      if (son.getAttribute('aria-pressed') !== 'true') return;
      son.setAttribute('aria-pressed', 'false');
      video.muted = true;
      if (calme) video.pause();
    };
    son.addEventListener('click', () => {
      const avec = son.getAttribute('aria-pressed') !== 'true';
      if (avec) coupeFilm();
      son.setAttribute('aria-pressed', String(avec));
      video.muted = !avec;
      if (avec) video.play().catch(() => {});
      else if (calme) video.pause();
    });
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) video.pause();
      else if (!calme || son.getAttribute('aria-pressed') === 'true') video.play().catch(() => {});
    }).observe(scene);
  }

  // Le menu Démarrer et le volume, posés au-dessus de leur tuile comme dans Argo ; un clic ailleurs ou Échap les ferme.
  const placeVolet = (img, boite, tuile) => {
    img.style.left = pc(boite.x - R.x, R.w);
    img.style.width = pc(boite.w, R.w);
    img.style.bottom = pc(R.y + R.h - (boite.y + boite.h), R.h);
    img.style.transformOrigin = `${(((tuile[0] + tuile[2] / 2 - boite.x) / boite.w) * 100).toFixed(2)}% 100%`;
    img.hidden = false;
  };
  placeVolet($('#volet-menu'), A.menu, A.tuiles.start);
  placeVolet($('#volet-volume'), A.volume, A.tuiles.volume);
  for (const b of $$('[data-tuile]', scene)) {
    const t = A.tuiles[b.dataset.tuile];
    b.style.left = pc(t[0] - 6 - R.x, R.w);
    b.style.top = pc(t[1] - 6 - R.y, R.h);
    b.style.width = pc(t[2] + 12, R.w);
    b.style.height = pc(t[3] + 12, R.h);
    b.hidden = false;
  }
  let ouvert = null;
  const fermer = () => {
    if (!ouvert) return;
    ouvert.volet.classList.remove('ouvert');
    ouvert.bouton.setAttribute('aria-expanded', 'false');
    ouvert = null;
  };
  for (const bouton of $$('[data-volet]', scene)) {
    const volet = document.getElementById(bouton.dataset.volet);
    bouton.addEventListener('click', (e) => {
      e.stopPropagation();
      const meme = ouvert && ouvert.bouton === bouton;
      fermer();
      if (meme) return;
      volet.classList.add('ouvert');
      bouton.setAttribute('aria-expanded', 'true');
      ouvert = { bouton, volet };
    });
  }
  document.addEventListener('click', (e) => { if (ouvert && !ouvert.volet.contains(e.target)) fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });

  // La caméra d'une scène : elle cadre un morceau de l'écran de 3840 × 2160, sans jamais montrer le bord.
  const camera = (cadre, cam) => {
    let cible = { x: 0, y: 0, w: ECRAN.w, h: ECRAN.h };
    const applique = () => {
      const W = cadre.clientWidth;
      const H = cadre.clientHeight;
      if (!W || !H) return;
      const couvre = Math.max(W / ECRAN.w, H / ECRAN.h);
      const k = Math.max(couvre, Math.min(W / cible.w, H / cible.h));
      const tx = Math.min(0, Math.max(W - ECRAN.w * k, W / 2 - (cible.x + cible.w / 2) * k));
      const ty = Math.min(0, Math.max(H - ECRAN.h * k, H / 2 - (cible.y + cible.h / 2) * k));
      cam.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k.toFixed(5)})`;
    };
    let premier = true;
    new ResizeObserver(() => {
      if (premier) {
        premier = false;
        cam.style.transition = 'none';
        applique();
        void cam.offsetWidth;
        cam.style.transition = '';
      } else applique();
    }).observe(cadre);
    return (rect) => { cible = rect; applique(); };
  };
  const enBoite = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });

  // Un défilé qui tourne tout seul tant que la scène est à l'écran, jusqu'au premier clic.
  const defile_auto = (cadre, avance, delai) => {
    let libre = true;
    let visible = false;
    let minuteur = null;
    const regle = () => {
      clearInterval(minuteur);
      minuteur = null;
      if (libre && visible && !calme && !document.hidden) minuteur = setInterval(avance, delai);
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; regle(); }, { threshold: 0.45 }).observe(cadre);
    document.addEventListener('visibilitychange', regle);
    return () => { libre = false; regle(); };
  };

  // La barre : ses 14 thèmes, ses 8 teintes, ses 4 tailles et ses 4 positions, avec la caméra qui suit.
  const blocBarres = $('[data-barres]');
  if (blocBarres) {
    const cadre = $('.scene', blocBarres);
    const cam = $('[data-camera]', cadre);
    const cadrer = camera(cadre, cam);
    const puces = $$('.puce', blocBarres);
    const variante = (groupe, valeur) => ({ theme: `t-${valeur}`, teinte: `v-${valeur}`, taille: `s-${valeur}`, position: valeur === 'bas' ? 't-verre' : `p-${valeur}` })[groupe];
    const etat = (v) => {
      const [k, n] = [v[0], v.slice(2)];
      return { theme: k === 't' ? n : 'verre', teinte: k === 'v' ? n : 'cristal', taille: k === 's' ? n : 'compact', position: k === 'p' ? n : 'bas' };
    };
    let actuelle = null;
    const montre = (v) => {
      if (v === actuelle) return;
      actuelle = v;
      const b = A.barres[v];
      const e = etat(v);
      for (const p of puces) p.setAttribute('aria-pressed', String(e[p.dataset.groupe] === p.dataset.valeur));
      // Sur un écran étroit, la caméra serre la barre autour du voilier, comme les gros plans de la vidéo.
      const etroit = cadre.clientWidth < 640;
      const large = etroit ? 1400 : Math.max(2700, b.w + 300);
      const centre = etroit ? 1600 : ECRAN.w / 2;
      if (e.position === 'bas') cadrer({ x: centre - large / 2, y: ECRAN.h - 10, w: large, h: 10 });
      else if (e.position === 'haut') cadrer({ x: centre - large / 2, y: 0, w: large, h: 10 });
      else cadrer({ x: 0, y: 0, w: ECRAN.w, h: ECRAN.h });
      const img = new Image();
      img.className = 'barre-choisie sortante';
      img.alt = '';
      enBoite(img, b);
      img.src = `medias/barres/${v}.webp`;
      cam.append(img);
      img.decode().catch(() => {}).then(() => {
        if (actuelle !== v) { img.remove(); return; }
        requestAnimationFrame(() => {
          img.classList.remove('sortante');
          for (const autre of $$('.barre-choisie', cam)) {
            if (autre === img) continue;
            autre.classList.add('sortante');
            setTimeout(() => autre.remove(), 460);
          }
        });
      });
    };
    const tour = [...$$('[data-groupe="theme"]', blocBarres), ...$$('[data-groupe="teinte"]', blocBarres).slice(1)]
      .map((p) => variante(p.dataset.groupe, p.dataset.valeur));
    let n = 0;
    const arrete = defile_auto(cadre, () => { n = (n + 1) % tour.length; montre(tour[n]); }, 1700);
    for (const p of puces) p.addEventListener('click', () => { arrete(); montre(variante(p.dataset.groupe, p.dataset.valeur)); });
    montre('t-verre');
  }

  // Les widgets : la barre en bas, et chaque panneau qui s'ouvre au-dessus de sa tuile, la caméra sur lui.
  const blocPanneaux = $('[data-panneaux]');
  if (blocPanneaux) {
    const cadre = $('.scene', blocPanneaux);
    const cam = $('[data-camera]', cadre);
    const cadrer = camera(cadre, cam);
    const barre = $('[data-boite]', cam);
    enBoite(barre, A.barres[barre.dataset.boite]);
    const panneaux = {};
    for (const img of $$('[data-panneau]', cam)) {
      enBoite(img, A.panneaux[img.dataset.panneau]);
      panneaux[img.dataset.panneau] = img;
    }
    const legende = $$('[data-choix]', blocPanneaux);
    const ORDRE = legende.map((b) => b.dataset.choix);
    const cibles = {};
    for (const b of legende) {
      const nom = b.dataset.choix;
      const t = A.tuiles[nom];
      const cible = document.createElement('button');
      cible.type = 'button';
      cible.className = 'cible';
      cible.setAttribute('aria-label', `Ouvrir ${$('b', b).textContent}`);
      cible.setAttribute('aria-pressed', 'false');
      enBoite(cible, { x: t[0] - 8, y: t[1] - 8, w: t[2] + 16, h: t[3] + 16 });
      cam.append(cible);
      cibles[nom] = cible;
    }
    let actif = null;
    const ouvre = (nom) => {
      if (nom === actif) return;
      if (actif) panneaux[actif].classList.remove('ouvert');
      actif = nom;
      panneaux[nom].classList.add('ouvert');
      for (const [k, c] of Object.entries(cibles)) c.setAttribute('aria-pressed', String(k === nom));
      for (const b of legende) b.setAttribute('aria-pressed', String(b.dataset.choix === nom));
      const p = A.panneaux[nom];
      const bas = A.capsule[1] + A.capsule[3] + 30;
      cadrer({ x: p.x - 150, y: p.y - 120, w: p.w + 300, h: bas - (p.y - 120) });
    };
    let n = 0;
    const arrete = defile_auto(cadre, () => { n = (n + 1) % ORDRE.length; ouvre(ORDRE[n]); }, 2800);
    const choisis = (nom) => { arrete(); n = ORDRE.indexOf(nom); ouvre(nom); };
    for (const [nom, c] of Object.entries(cibles)) c.addEventListener('click', () => choisis(nom));
    for (const b of legende) b.addEventListener('click', () => choisis(b.dataset.choix));
    ouvre(ORDRE[0]);
  }

  // Le mur des widgets, et le compte jusqu'à 70.
  const mur = $('[data-mur]');
  if (mur) {
    A.mur.forEach((t, i) => {
      const img = new Image();
      img.alt = '';
      img.loading = 'lazy';
      img.width = Math.round(t.w / 2);
      img.height = Math.round(t.h / 2);
      img.style.setProperty('--i', i);
      img.src = `medias/tuiles/${t.id}.webp`;
      mur.append(img);
    });
  }
  const compteur = $('[data-compteur]');
  if (compteur && !calme) {
    const mot = $('.mot', compteur) || compteur;
    const fin = Number(mot.textContent) || 70;
    mot.textContent = '0';
    compteur.closest('[data-titre]').addEventListener('vu', () => {
      const debut = performance.now();
      const pas = (t) => {
        const p = Math.min(1, (t - debut) / 1500);
        mot.textContent = String(Math.round(fin * (1 - (1 - p) ** 3)));
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    }, { once: true });
  }

  // Argo Fichiers : Claude ouvert ou fermé sur le même dossier, au bouton ou à Ctrl + I quand la fenêtre est à l'écran.
  const bascule = $('[data-bascule]');
  const claude = $('[data-claude]');
  const basculer = () => {
    const avec = bascule.getAttribute('aria-pressed') !== 'true';
    bascule.setAttribute('aria-pressed', String(avec));
    claude.classList.toggle('visible', avec);
    $('[data-etiquette]', bascule).textContent = avec ? 'Fermer Claude' : 'Ouvrir Claude';
  };
  bascule.addEventListener('click', basculer);
  let fichiersVisibles = false;
  new IntersectionObserver(([e]) => { fichiersVisibles = e.intersectionRatio >= 0.4; }, { threshold: [0, 0.4, 1] })
    .observe($('[data-vitrine-fichiers]'));
  document.addEventListener('keydown', (e) => {
    if (fichiersVisibles && e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      basculer();
    }
  });

  // Le gestionnaire : ses pages en onglets.
  for (const bloc of $$('[data-onglets]')) {
    const onglets = $$('[role="tab"]', bloc);
    for (const onglet of onglets) {
      onglet.addEventListener('click', () => {
        for (const o of onglets) o.setAttribute('aria-selected', String(o === onglet));
        for (const vue of $$('.vue', bloc)) vue.classList.toggle('visible', vue.id === onglet.getAttribute('aria-controls'));
      });
    }
  }

  // L'installateur : la même suite que le vrai, pièce par pièce.
  const fenetre = $('[data-installateur]');
  const pieces = $$('[data-piece]', fenetre);
  const titre = $('[data-inst-titre]', fenetre);
  const sous = $('[data-inst-sous]', fenetre);
  const plein = $('[data-inst-plein]', fenetre);
  const lancer = $('[data-lancer]');
  let minuteurs = [];
  const apres = (ms, f) => minuteurs.push(setTimeout(f, ms));
  const etat = (i, vive, faite) => { pieces[i].classList.toggle('vive', vive); pieces[i].classList.toggle('faite', faite); };
  lancer.addEventListener('click', () => {
    minuteurs.forEach(clearTimeout);
    minuteurs = [];
    fenetre.classList.remove('fini');
    plein.style.transition = 'none';
    plein.style.width = '0%';
    void plein.offsetWidth;
    plein.style.transition = '';
    pieces.forEach((_, i) => etat(i, i === 0, false));
    titre.textContent = 'Installation d’Argo…';
    sous.textContent = 'La barre, Argo Fichiers et le gestionnaire des tâches.';
    lancer.disabled = true;
    apres(60, () => { plein.style.width = '30%'; });
    apres(1300, () => { etat(0, true, true); etat(1, true, false); plein.style.width = '86%'; });
    apres(2700, () => { etat(1, true, true); etat(2, true, false); plein.style.width = '100%'; });
    apres(3600, () => {
      etat(2, true, true);
      fenetre.classList.add('fini');
      titre.textContent = 'Argo est installé';
      sous.textContent = 'Il s’ouvre…';
      lancer.disabled = false;
      lancer.textContent = 'Revoir l’installation';
    });
  });

  // La dernière version, lue dans le latest.json que la barre lit aussi : le lien, la taille, l'empreinte.
  fetch('latest.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((m) => {
      const p = m && m.platforms && m.platforms['windows-x86_64'];
      if (!p || !p.url) return;
      for (const a of $$('a.telecharger')) a.href = p.url;
      const mo = p.taille ? ` · ${Math.round(p.taille / 1e6)} Mo` : '';
      for (const e of $$('[data-meta]')) e.textContent = `Gratuit · Windows 11, 64 bits${mo} · version ${m.version}`;
      for (const e of $$('[data-version]')) e.textContent = `version ${m.version}`;
      if (p.sha256) for (const e of $$('[data-empreinte]')) e.textContent = p.sha256;
    })
    .catch(() => {});
})();
