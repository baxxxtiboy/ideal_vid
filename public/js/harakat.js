'use strict';
/* =====================================================================
   HARAKAT.JS — minimalistik animatsiyalar (css/harakat.css bilan)
   - kartochkalar ekranga chiqqanda asta ko'tariladi
   - mahsulot oynasi: rasm va matn birin-ketin paydo bo'ladi
   - savatga qo'shilganda oltin nuqta savat tugmasiga uchadi
   - bo'lim almashganda sahifa yumshoq kiradi
   O'chirish uchun: HARAKAT_YOQ = false
   ===================================================================== */
const HARAKAT_YOQ = true;
if (!HARAKAT_YOQ) document.documentElement.classList.add('harakatsiz');

const HARAKAT = {
  /** Kartochkalar ko'ringanda birin-ketin chiqadi */
  kartalar(grid) {
    const kartalar = $$('.card', grid);
    if (!HARAKAT_YOQ || !('IntersectionObserver' in window)) return kartalar.forEach((k) => k.classList.add('korindi'));
    const kuz = new IntersectionObserver((list) => {
      list.filter((e) => e.isIntersecting).forEach((e) => {
        kuz.unobserve(e.target);
        const tartib = kartalar.indexOf(e.target) % 4;        // bir qatordagilar ketma-ket
        setTimeout(() => e.target.classList.add('korindi'), tartib * 70);
      });
    }, { threshold: 0.1 });
    kartalar.forEach((k) => kuz.observe(k));
  },

  /** Mahsulot oynasi birinchi chizilganda matnlar birin-ketin chiqadi */
  oyna(s) {
    if (!HARAKAT_YOQ) return;
    s.root.classList.add('pz-kel');
    setTimeout(() => s.root.classList.remove('pz-kel'), 1000);   // miqdor o'zgarganda qayta o'ynamasin
  },

  /** Tugmadan savat tugmasiga kichik oltin nuqta uchadi, keyin belgi sakraydi */
  savatga(manba) {
    const tab = $('.tabbar .tab[data-t="cart"]');
    if (!HARAKAT_YOQ || !manba || !tab) return HARAKAT.belgi();
    const a = manba.getBoundingClientRect(), b = tab.getBoundingClientRect();
    if (!a.width) return HARAKAT.belgi();
    const x = a.left + a.width / 2, y = a.top + a.height / 2;
    const dx = b.left + b.width / 2 - x, dy = b.top + 18 - y;
    const n = document.createElement('i');
    n.className = 'uchar-nuqta';
    n.style.left = x + 'px'; n.style.top = y + 'px';
    document.body.appendChild(n);
    n.animate([
      { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${Math.min(dy, 0) * 0.5 - 60}px)) scale(1)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.4)`, opacity: 0.6 }
    ], { duration: 650, easing: 'cubic-bezier(.5,0,.4,1)' }).finished
      .then(() => { n.remove(); HARAKAT.belgi(); })
      .catch(() => n.remove());
  },

  /** Savat belgisi bir marta sakraydi */
  belgi() {
    const b = $('#cart-bdg');
    if (!b || !HARAKAT_YOQ) return;
    b.classList.remove('sakra'); void b.offsetWidth; b.classList.add('sakra');
  },

  /** Bo'lim almashganda sahifa yumshoq kiradi */
  bolim(view) {
    if (!view || !HARAKAT_YOQ) return;
    view.classList.remove('kirdi'); void view.offsetWidth; view.classList.add('kirdi');
  }
};
