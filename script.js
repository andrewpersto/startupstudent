/* The Student Founder — site behavior.
   Signup forms post to a Google Apps Script web app that writes to a Google Sheet
   and sends the notification + welcome emails. */

(function () {
  'use strict';

  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbx9RlRL4sLZrTAoRuuaAoxf5gRypanyWEJR69WZG55gNbZynzUC2U4AdFn5pOiJ8-tVqw/exec';
  var SITE = 'https://www.thestudentfounder.com';
  /* Dated notes: anything with data-until is removed once that time has passed. */
  Array.prototype.forEach.call(document.querySelectorAll('[data-until]'), function (el) {
    var t = Date.parse(el.getAttribute('data-until'));
    if (!isNaN(t) && Date.now() > t) el.parentNode.removeChild(el);
  });

  // Set this to the retail pre-order link when it exists. Empty means no pre-order button.
  var PREORDER_URL = 'https://www.amazon.com/dp/B0GY13P6QQ';

  /* Google Analytics events. No-op when gtag is absent or blocked. */
  function track(name, params) {
    if (typeof window.gtag !== 'function') return;
    try { window.gtag('event', name, params || {}); } catch (e) {}
  }

  /* ---------- Agency Quotient ---------- */
  var aqInput = document.getElementById('aq-days');
  var aqReadout = document.getElementById('aq-readout');
  var aqShare = document.getElementById('aq-share');
  var aqEcho = document.getElementById('aq-echo');
  var aqCopy = document.getElementById('aq-copy');
  var aqX = document.getElementById('aq-x');
  var runIt = document.getElementById('run-it');
  var aqValue = '';
  var aqTracked = false;

  var DEFAULT_READOUT = aqReadout ? aqReadout.innerHTML : '';

  /* Live count of answers, shown once there are enough to mean something. */
  var aqLive = document.getElementById('aq-live');
  if (aqLive && ENDPOINT.indexOf('http') === 0 && window.fetch) {
    fetch(ENDPOINT + '?stats=aq', { redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok && d.count >= 20 && d.median !== null) {
          document.getElementById('aq-live-count').textContent = d.count.toLocaleString();
          document.getElementById('aq-live-median').textContent = d.median;
          aqLive.hidden = false;
        }
      })
      .catch(function () {});
  }

  function readoutFor(n) {
    if (n === 0) {
      return '<strong>Zero.</strong> You acted the day you saw it. That\u2019s the bar I hold myself to. Now do the same with the next idea.';
    }
    if (n <= 7) {
      return '<strong>Under a week.</strong> My own first count was under seven, and I’d call that slow now. The bar I hold myself to today is the same day.';
    }
    if (n <= 30) {
      return '<strong>Weeks.</strong> That\u2019s long enough to talk yourself out of it. I wrote the 30-day sprint at the back of the book for this number.';
    }
    if (n <= 365) {
      return '<strong>Months.</strong> In the book, a student who has a laundry-room idea in September and is still describing it at Thanksgiving scores a seventy. That count keeps climbing until they act, and so does yours.';
    }
    return '<strong>Over a year.</strong> Your bank account and your connections didn\u2019t set that number, so you can change it. Start with the next idea.';
  }

  function updateAQ() {
    var raw = aqInput.value.trim();
    var n = raw === '' ? NaN : Math.max(0, Math.floor(Number(raw)));
    aqReadout.classList.add('is-updating');
    window.setTimeout(function () {
      if (isNaN(n)) {
        aqValue = '';
        aqReadout.innerHTML = DEFAULT_READOUT;
        aqShare.hidden = true;
      } else {
        aqValue = String(n);
        aqReadout.innerHTML = readoutFor(n);
        aqEcho.textContent = aqValue;
        var text = 'My Agency Quotient: ' + aqValue + ' day' + (n === 1 ? '' : 's') + ' between the idea and the first action. What’s yours? ' + SITE + '/#aq';
        aqX.href = 'https://x.com/intent/post?text=' + encodeURIComponent(text);
        aqShare.hidden = false;
        if (!aqTracked) { aqTracked = true; track('aq_answered', { aq_days: n }); }
      }
      if (runIt) runIt.hidden = isNaN(n);
      aqReadout.classList.remove('is-updating');
    }, 120);
  }

  if (aqInput) {
    aqInput.addEventListener('input', updateAQ);
    aqCopy.addEventListener('click', function () {
      var line = 'Mine was ' + aqValue + ' days. ' + SITE + '/#aq';
      var done = function () {
        aqCopy.textContent = 'Copied';
        window.setTimeout(function () { aqCopy.textContent = 'Copy'; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(line).then(done, done);
      } else {
        done();
      }
    });
  }

  /* ---------- Signup forms ---------- */
  function setStatus(form, msg, state) {
    var el = form.querySelector('.status');
    if (!el) return;
    el.textContent = msg || '';
    if (state) { el.setAttribute('data-state', state); } else { el.removeAttribute('data-state'); }
  }

  function validEmail(s) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
  }

  function submitForm(form) {
    var input = form.querySelector('input[type="email"]');
    var button = form.querySelector('button[type="submit"]');
    var email = (input.value || '').trim();

    if (!validEmail(email)) {
      setStatus(form, 'That email doesn’t look complete. Check it and try again.', 'error');
      input.focus();
      return;
    }

    var body = new URLSearchParams();
    body.set('email', email);
    body.set('source', form.getAttribute('data-source') || '');
    body.set('page', window.location.pathname);
    body.set('referrer', document.referrer || '');
    body.set('ua', navigator.userAgent || '');
    body.set('website', (form.querySelector('input[name="website"]') || {}).value || '');
    if (aqValue !== '') body.set('aq_days', aqValue);

    button.disabled = true;
    var label = button.textContent;
    button.textContent = 'Sending';
    setStatus(form, '', null);

    var finish = function (ok, errMsg, signupId) {
      button.disabled = false;
      button.textContent = label;
      if (ok) {
        form.classList.add('is-done');
        setStatus(form, '', null);
        try { window.localStorage.setItem('tsf_signed_up', '1'); } catch (e) {}
        document.dispatchEvent(new Event('tsf:signed-up'));
        track('sign_up', { method: 'email', form_source: form.getAttribute('data-source') || '', aq_days: aqValue || undefined });
        if (signupId) addNoteForm(form, signupId);
        Array.prototype.forEach.call(document.querySelectorAll('form.signup'), function (f) {
          if (f !== form) markListed(f);
        });
      } else {
        setStatus(form, errMsg || 'Something broke on our end. Try again in a minute, or email andrewashur@gmail.com.', 'error');
      }
    };

    if (!ENDPOINT || ENDPOINT.indexOf('http') !== 0) {
      finish(false, 'Signups aren’t connected yet. Read chapter one in the meantime.');
      return;
    }

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      redirect: 'follow'
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) {
          finish(true, null, data.id);
        } else if (data && data.error === 'invalid_email') {
          finish(false, 'That email doesn’t look complete. Check it and try again.');
        } else {
          finish(false);
        }
      })
      .catch(function () { finish(false); });
  }

  /* ---------- Optional note after signup ---------- */
  var noteCount = 0;
  function addNoteForm(form, signupId) {
    var done = form.querySelector('.done');
    if (!done || done.querySelector('.note')) return;
    noteCount += 1;
    var nid = 'note-' + noteCount;
    var wrap = document.createElement('div');
    wrap.className = 'note';
    wrap.innerHTML =
      '<label for="' + nid + '">Anything you want to tell me? What you\u2019re building, or what\u2019s stopping you.</label>' +
      '<textarea id="' + nid + '" rows="3" maxlength="1000" placeholder="Optional"></textarea>' +
      '<div class="note-row"><button type="button">Send note</button><span class="note-hint">It comes straight to my inbox.</span></div>' +
      '<p class="note-status" role="status" aria-live="polite"></p>';
    done.appendChild(wrap);
    var ta = wrap.querySelector('textarea');
    var btn = wrap.querySelector('button');
    var status = wrap.querySelector('.note-status');
    btn.addEventListener('click', function () {
      var note = ta.value.trim();
      if (!note) { status.textContent = 'Write something first, or skip it. It\u2019s optional.'; ta.focus(); return; }
      btn.disabled = true;
      btn.textContent = 'Sending';
      var body = new URLSearchParams();
      body.set('action', 'note');
      body.set('id', signupId);
      body.set('note', note);
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        redirect: 'follow'
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && d.ok) {
            wrap.innerHTML = '<p class="note-sent"><strong>Got it.</strong> Thanks for telling me.</p>';
            track('note_sent', { form_source: form.getAttribute('data-source') || '' });
          } else {
            throw new Error('not ok');
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = 'Send note';
          status.textContent = 'That didn\u2019t send. Try again in a minute.';
        });
    });
  }

  var forms = document.querySelectorAll('form.signup');
  Array.prototype.forEach.call(forms, function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      submitForm(form);
    });
  });

  var alreadySignedUp = false;
  try { alreadySignedUp = window.localStorage.getItem('tsf_signed_up') === '1'; } catch (e) {}

  /* People already on the list see a confirmation instead of another form. */
  function markListed(form) {
    if (form.classList.contains('is-done')) return;
    form.classList.add('is-done', 'is-returning');
    var done = form.querySelector('.done');
    if (done) {
      done.innerHTML = '<strong>You’re on the list.</strong><p>The book is out February 23, 2027. Kindle preorders are open. I’ll write when the paperback and hardcover are, and on the day it’s out.</p>' +
        '<div class="done-actions"><a class="btn" href="prologue.html" data-cta="done-read">Read chapter one <span class="arr" aria-hidden="true">&rarr;</span></a>' +
        '<a class="btn ghost" href="the-student-founder-chapter-one.pdf" download data-pdf>Download the PDF</a></div>';
    }
  }
  if (alreadySignedUp) Array.prototype.forEach.call(forms, markListed);

  /* Preorder: set PREORDER_URL at the top of this file to the Amazon link and every
     preorder button on the site turns on. Until then the chapter-one form is the ask. */
  if (PREORDER_URL) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-when="live"]'), function (el) { el.hidden = false; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-when="pre"]'), function (el) { el.hidden = true; });
    Array.prototype.forEach.call(document.querySelectorAll('a[data-preorder-link]'), function (a) { a.href = PREORDER_URL; });
    Array.prototype.forEach.call(document.querySelectorAll('.top-link, .sticky-cta'), function (a) {
      a.href = PREORDER_URL; a.target = '_blank'; a.rel = 'noopener';
      a.removeAttribute('data-focus');
      a.setAttribute('data-cta', a.classList.contains('top-link') ? 'preorder-header' : 'preorder-sticky');
      a.innerHTML = a.classList.contains('top-link') ? 'Preorder<span class="tl-long"> on Kindle</span> <span aria-hidden="true">&rarr;</span>' : 'Preorder on Kindle <span aria-hidden="true">&rarr;</span>';
    });
  }

  /* Copy-link buttons (end of chapter one, newsletter issues). */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-copy]') : null;
    if (!b) return;
    var url = b.getAttribute('data-copy');
    var label = b.querySelector('[data-label]') || b;
    var done = function () {
      label.textContent = 'Link copied';
      track('share', { method: 'copy_link', item_id: b.getAttribute('data-item') || 'chapter-one' });
      window.setTimeout(function () { label.textContent = 'Copy link'; }, 2500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link', url); });
    } else {
      window.prompt('Copy this link', url);
    }
  });

  /* Share rows: the phone's own share sheet where there is one, and tracking. */
  Array.prototype.forEach.call(document.querySelectorAll('.share-native'), function (b) {
    if (typeof navigator.share === 'function') b.hidden = false;
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-share]') : null;
    if (!el) return;
    var row = el.closest('.share');
    var item = row ? row.getAttribute('data-share-item') : '';
    var method = el.getAttribute('data-share');
    if (method === 'native' && row) {
      navigator.share({ title: row.getAttribute('data-share-title'), url: row.getAttribute('data-share-url') })
        .then(function () { track('share', { method: 'native', item_id: item }); }, function () {});
      return;
    }
    track('share', { method: method, item_id: item });
  });

  /* ---------- Click tracking: CTAs and the PDF ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-cta], a[data-pdf]') : null;
    if (!a) return;
    if (a.hasAttribute('data-pdf')) {
      track('file_download', { file_name: 'the-student-founder-chapter-one.pdf', link_location: window.location.pathname });
    } else {
      track('cta_click', { cta: a.getAttribute('data-cta') });
    }
  });

  /* Header and sticky buttons: jump to the email box and focus it. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-focus]') : null;
    if (!a) return;
    var target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    var form = target.closest('form');
    if (form && form.classList.contains('is-done')) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(function () { try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); } }, 350);
  });

  /* ---------- Sticky CTA on small screens ---------- */
  var sticky = document.querySelector('.sticky-cta');
  if (sticky && (PREORDER_URL || !alreadySignedUp) && forms.length) {
    var formsInView = 0;
    var pastHero = false;
    var updateSticky = function () {
      var show = pastHero && formsInView === 0 && !document.body.classList.contains('signed-up');
      sticky.hidden = !show;
      sticky.classList.toggle('is-visible', show);
      document.body.classList.toggle('sticky-on', show);
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.target === forms[0]) { pastHero = !en.isIntersecting && en.boundingClientRect.top < 0; }
          formsInView += en.isIntersecting ? 1 : -1;
          if (formsInView < 0) formsInView = 0;
        });
        updateSticky();
      }, { threshold: 0.2 });
      Array.prototype.forEach.call(forms, function (f) { io.observe(f); });
    }
    document.addEventListener('tsf:signed-up', function () {
      document.body.classList.add('signed-up');
      updateSticky();
    });
  }

  /* ---------- Top bar background after scroll ---------- */
  var top = document.querySelector('.top');
  if (top) {
    var onTop = function () { top.classList.toggle('is-scrolled', window.scrollY > 24); };
    window.addEventListener('scroll', onTop, { passive: true });
    onTop();
  }

  /* ---------- Draw the line when it comes into view ---------- */
  var lineFigure = document.querySelector('.line-figure');
  if (lineFigure) {
    if ('IntersectionObserver' in window) {
      var lio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { lineFigure.classList.add('is-drawn'); lio.disconnect(); }
        });
      }, { threshold: 0.35 });
      lio.observe(lineFigure);
    } else {
      lineFigure.classList.add('is-drawn');
    }
  }

  /* ---------- Newsletter signup (beehiiv embed) ----------
     The embed runs in an iframe and only shows a check mark. It also posts a
     message to this page when a signup goes through, so we say thanks here. */
  var bhFrame = document.querySelector('iframe.beehiiv');
  if (bhFrame) {
    var bhDone = false;
    window.addEventListener('message', function (ev) {
      if (bhDone || ev.origin !== 'https://embeds.beehiiv.com') return;
      if (!ev.data || ev.data.type !== 'BEEHIIV_SUBSCRIBER_FORM_SUBMITTED') return;
      bhDone = true;
      track('sign_up', { method: 'newsletter', form_source: bhFrame.getAttribute('data-source') || 'newsletter-page' });

      var note = document.createElement('p');
      note.className = 'nl-done';
      note.setAttribute('role', 'status');
      note.innerHTML = '<strong>You\u2019re subscribed.</strong> Thanks for signing up.';
      bhFrame.parentNode.insertBefore(note, bhFrame);
      bhFrame.hidden = true;

      if (typeof HTMLDialogElement !== 'function') return;
      var dlg = document.createElement('dialog');
      dlg.className = 'nl-thanks';
      dlg.setAttribute('aria-labelledby', 'nl-thanks-h');
      dlg.innerHTML =
        '<p class="kicker">The Student Founder newsletter</p>' +
        '<h2 class="h2" id="nl-thanks-h">You\u2019re <span>subscribed</span></h2>' +
        '<p>Thanks for signing up. You\u2019ll get one email each Saturday morning.</p>' +
        '<div class="nl-thanks-row">' +
        '<a class="btn" href="/#email-hero" data-cta="newsletter-thanks-chapter">Read chapter one free <span class="arr">\u2192</span></a>' +
        '<button type="button" class="nl-close">Close</button>' +
        '</div>';
      document.body.appendChild(dlg);
      dlg.querySelector('.nl-close').addEventListener('click', function () { dlg.close(); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
      try { dlg.showModal(); } catch (e) {}
    });
  }

  /* ---------- Reading progress (prologue) ---------- */
  var progress = document.querySelector('.progress');
  if (progress) {
    var onScroll = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      progress.style.width = pct + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();
