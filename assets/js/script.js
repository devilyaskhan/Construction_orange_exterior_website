'use strict';

/* Set the three POST URLs here when connecting a form service. Each receives
   multipart/form-data. Confirm acceptance with {"ok":true}, {"success":true}
   or HTTP 204. An empty URL uses a local email draft, never a mock response. */
const FORM_ENDPOINTS = {
  estimate: '', // Both the short form and the full photo estimate
  contact: '',
  updates: ''
};

(() => {
  document.documentElement.classList.add('has-js');
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const email = 'info@orangeexteriors.com';

  function animateIn(element) {
    if (reducedMotion.matches || !element.animate) return;
    element.animate([{ opacity: .42 }, { opacity: 1 }], { duration: 270, easing: 'ease-out' });
  }

  // Keep the masthead readable once it leaves the transparent hero area.
  function stickyHeader() {
    const header = $('.site-header');
    if (!header) return;
    let queued = false;
    const update = () => {
      header.classList.toggle('is-stuck', window.scrollY > 6);
      queued = false;
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pageshow', update);
  }

  // Reveal a floating shortcut once the visitor has scrolled past the hero.
  function backToTop() {
    const buttons = all('.back-top');
    if (!buttons.length) return;
    let queued = false;
    const update = () => {
      const show = window.scrollY > 320;
      buttons.forEach(button => button.classList.toggle('is-visible', show));
      queued = false;
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pageshow', update);
  }

  function navigation() {
    const header = $('.header-layout');
    const menu = $('.menu-toggle');
    const services = $('.nav-services');
    const toggle = $('.dropdown-toggle');
    const compact = matchMedia('(max-width: 980px)');
    let pinned = false;

    function dropdown(open, byClick = false) {
      pinned = open && byClick;
      services.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    function showMenu(open) {
      header.classList.toggle('is-open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (!open) dropdown(false);
    }
    menu.addEventListener('click', () => showMenu(!header.classList.contains('is-open')));
    toggle.addEventListener('click', () => dropdown(!pinned, true));
    services.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && !compact.matches && !pinned) dropdown(true);
    });
    services.addEventListener('pointerleave', () => {
      if (!pinned && !compact.matches && !$('.dropdown').contains(document.activeElement)) dropdown(false);
    });
    services.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' && !event.target.closest('.dropdown')) {
        event.preventDefault();
        dropdown(true, true);
        $('.dropdown a').focus();
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (services.classList.contains('is-open')) {
        dropdown(false);
        toggle.focus();
      } else if (header.classList.contains('is-open')) {
        showMenu(false);
        menu.focus();
      }
    });
    document.addEventListener('click', event => {
      if (!services.contains(event.target)) dropdown(false);
      if (!header.contains(event.target) || event.target.closest('a')) showMenu(false);
    });
    header.addEventListener('focusout', event => {
      if (!event.relatedTarget) return;
      if (!services.contains(event.relatedTarget)) dropdown(false);
      if (!header.contains(event.relatedTarget)) showMenu(false);
    });
    compact.addEventListener('change', () => showMenu(false));
    window.addEventListener('pageshow', () => showMenu(false));
  }

  // The comparisons and reviews share the same cyclic, keyboard-accessible controls.
  function pager(root, itemName, render) {
    const dots = $('.dots', root);
    let page = 0;
    const change = destination => {
      const count = dots.children.length;
      page = (destination + count) % count;
      Array.from(dots.children).forEach((dot, i) => {
        if (page === i) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      render(page);
    };
    const step = offset => change(page + offset);
    $('.previous', root).addEventListener('click', () => step(-1));
    $('.next', root).addEventListener('click', () => step(1));
    function reset(count) {
      dots.replaceChildren();
      for (let i = 0; i < count; i++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `${itemName} ${i + 1} of ${count}`);
        button.addEventListener('click', () => change(i));
        dots.append(button);
      }
      change(0);
    }
    return { step, reset };
  }

  function swipe(element, step) {
    let start;
    element.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    // Don't let a horizontal swipe suppress the next tap. Keep scroll and pinch zoom native.
    element.addEventListener('touchmove', event => {
      if (!start || !event.cancelable || event.touches.length !== 1) return;
      const point = event.touches[0];
      if (Math.abs(point.clientX - start.clientX) > 2 * Math.abs(point.clientY - start.clientY)) event.preventDefault();
    }, { passive: false });
    element.addEventListener('touchcancel', () => { start = null; }, { passive: true });
    element.addEventListener('touchend', event => {
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY)) {
        step(dx < 0 ? 1 : -1);
      }
      start = null;
    }, { passive: true });
  }

  function reviews(section) {
    const list = $('.review-cards', section);
    const cards = all('.review', list);
    const expand = $('.read-reviews', section);
    const controls = $('.carousel-controls', section);
    let perView, expanded = false;
    const pages = pager(section, 'Review group', page => {
      cards.forEach((card, i) => { card.hidden = !expanded && Math.floor(i / perView) !== page; });
      animateIn(list);
    });
    function layout() {
      const count = Number(getComputedStyle(list).getPropertyValue('--per-view')) || 1;
      if (perView === count) return;
      perView = count;
      pages.reset(Math.ceil(cards.length / count));
    }
    expand.addEventListener('click', () => {
      expanded = !expanded;
      expand.setAttribute('aria-expanded', String(expanded));
      $('span', expand).textContent = expanded ? 'Show Fewer Reviews' : 'Read More Reviews';
      controls.hidden = expanded;
      list.classList.toggle('expanded', expanded);
      pages.reset(Math.ceil(cards.length / perView));
    });
    swipe(list, offset => { if (!expanded) pages.step(offset); });
    layout();
    new ResizeObserver(layout).observe(list);
  }

  // One modal viewer for both gallery photos and full-size before/after pairs.
  function showPhotos(photos, current = 0) {
    const dialog = document.createElement('dialog');
    dialog.className = 'viewer';
    dialog.setAttribute('aria-label', 'Project photos');
    dialog.innerHTML = `
      <button type="button" class="dialog-close" aria-label="Close photos"><span class="icon i-close"></span></button>
      <figure>
        <img alt="">
        <figcaption aria-live="polite">
          <p><span></span><small></small></p>
          <div class="carousel-controls">
            <button type="button" class="previous" aria-label="Previous photo"><span class="icon i-arrow"></span></button>
            <span class="counter"></span>
            <button type="button" class="next" aria-label="Next photo"><span class="icon i-arrow"></span></button>
          </div>
        </figcaption>
      </figure>`;
    const image = $('img', dialog);
    function step(offset) {
      current = (current + offset + photos.length) % photos.length;
      const photo = photos[current];
      image.src = photo.src;
      image.alt = photo.alt;
      image.width = photo.width;
      image.height = photo.height;
      $('p span', dialog).textContent = photo.title;
      $('small', dialog).textContent = photo.caption;
      $('.counter', dialog).textContent = `${current + 1} / ${photos.length}`;
      animateIn(image);
    }
    $('.carousel-controls', dialog).hidden = photos.length === 1;
    $('.dialog-close', dialog).addEventListener('click', () => dialog.close());
    $('.previous', dialog).addEventListener('click', () => step(-1));
    $('.next', dialog).addEventListener('click', () => step(1));
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    swipe(image, step);
    document.body.append(dialog);
    step(0);
    dialog.showModal();
  }

  function projects(section) {
    const cards = all('.project-card', section);
    const filters = all('[data-filter]', section);
    const select = $('.category-select select', section);
    const illustrated = section.classList.contains('selected-projects');
    const visible = () => cards.filter(card => !card.hidden);
    function filter(category) {
      select.value = category;
      filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
      cards.forEach(card => { card.hidden = category !== 'All Projects' && category !== card.dataset.category; });
      const count = visible().length;
      $('#project-status').textContent = `${count} ${count === 1 ? 'project' : 'projects'} shown.`;
      animateIn($('.project-grid', section));
    }
    filters.forEach(button => button.addEventListener('click', () => filter(button.dataset.filter)));
    if (select) select.addEventListener('change', () => filter(select.value));
    cards.forEach(card => {
      $('a', card).addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const group = visible();
        const photos = group.map(item => {
          const img = $('img', item);
          return {
            src: img.src, alt: img.alt,
            width: img.getAttribute('width'), height: img.getAttribute('height'),
            title: $('h3', item).textContent,
            caption: $('p', item).textContent + (illustrated ? ' · Illustration' : '')
          };
        });
        showPhotos(photos, group.indexOf(card));
      });
    });
  }

  function comparisons(figure) {
    const pairs = [
      {
        title: 'Stucco Repair & Refinish', location: 'Greater Edmonton, AB', key: 'refinish', width: 1100, heights: [804, 807],
        descriptions: ['Traditional grey stucco on a two-storey home before refinishing', 'The same exterior with a clean, new white stucco finish']
      },
      {
        title: 'Stonework & Wall Repair', location: 'Greater Edmonton, AB', key: 'masonry', width: 1100, heights: [672, 681],
        descriptions: ['Damage exposed behind the stone at an entry corner', 'Restored stucco and a new stone finish on the same corner']
      },
      {
        title: 'Parging & Finish', location: 'Greater Edmonton, AB', key: 'parging', width: 1060, heights: [795, 795],
        descriptions: ['Cracked parging along the foundation of a brick home', 'The same foundation with new textured parging']
      }
    ];
    const stage = $('.compare-stage', figure);
    const slider = $('.compare-range', stage);
    const title = $('.pair-name', figure);
    const images = all('.pane img', stage);
    const badges = all('.badge', stage);
    let active;
    function split() {
      const value = slider.valueAsNumber;
      stage.style.setProperty('--split', `${value}%`);
      slider.setAttribute('aria-valuetext', `${value}% before, ${100 - value}% after`);
      // Allow room for the longer label and its inset at the current font size.
      const labelWidth = 6.65 * parseFloat(getComputedStyle(stage).fontSize);
      const badgeRoom = Math.ceil(100 * labelWidth / stage.clientWidth);
      badges[0].hidden = value < badgeRoom;
      badges[1].hidden = value > 100 - badgeRoom;
    }
    slider.addEventListener('input', split);
    const pages = pager(figure, 'Comparison', index => {
      const pair = pairs[index];
      const firstLoad = !active;
      active = ['before', 'after'].map((state, i) => ({
        title: `${i === 0 ? 'Before' : 'After'} — ${pair.title}`,
        caption: pair.location, src: `assets/images/${pair.key}-${state}.webp`,
        alt: pair.descriptions[i], width: pair.width, height: pair.heights[i]
      }));
      if (!firstLoad) {
        images.forEach((img, i) => {
          const { width, height, alt, src } = active[i];
          Object.assign(img, { width, height, alt, src });
        });
        animateIn(stage);
      }
      $('strong', title).textContent = pair.title;
      $('span', title).textContent = pair.location;
      slider.value = '50';
      split();
    });
    pages.reset(pairs.length);
    new ResizeObserver(split).observe(stage);
    title.addEventListener('click', () => showPhotos(active));
  }

  // The photo list survives validation errors and failed deliveries. URLs are tab-local.
  function photoPicker(form) {
    const input = $('input[type=file]', form);
    const files = [];
    if (!input) return { files, clear() {} };
    const zone = $('.upload-zone', form);
    const list = $('.previews', form);
    const note = $('.photo-note', form);
    const submit = $('[type=submit]', form);
    const maxBytes = 20 * 1024 * 1024;
    function sync(error = '') {
      if (typeof DataTransfer !== 'undefined') {
        const transfer = new DataTransfer();
        files.forEach(file => transfer.items.add(file));
        input.files = transfer.files;
      } else input.value = '';
      note.classList.toggle('error', Boolean(error));
      note.textContent = error || (files.length ? `${files.length} photo${files.length === 1 ? '' : 's'} selected.` : '');
    }
    function preview(file, image) {
      const item = document.createElement('li');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${file.name}`);
      remove.innerHTML = '<span class="icon i-close" aria-hidden="true"></span>';
      remove.addEventListener('click', () => {
        if (form.hasAttribute('aria-busy')) return;
        files.splice(files.indexOf(file), 1);
        URL.revokeObjectURL(image.src);
        item.remove();
        sync();
        input.focus({ preventScroll: true });
      });
      item.append(image, remove);
      list.append(item);
    }
    async function add(incoming) {
      if (input.disabled || form.hasAttribute('aria-busy')) return;
      input.disabled = submit.disabled = true;
      const errors = new Set();
      for (const file of incoming) {
        if (files.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) continue;
        if (files.length >= 10) { errors.add('Choose up to 10 photos.'); break; }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          errors.add('Only JPG, PNG and WebP photos can be added.');
          continue;
        }
        if (files.reduce((sum, f) => sum + f.size, file.size) > maxBytes) {
          errors.add('Photos must total 20 MB or less.');
          continue;
        }
        const image = new Image(80, 80);
        image.alt = `Preview of ${file.name}`;
        image.src = URL.createObjectURL(file);
        try {
          await image.decode();
          files.push(file);
          preview(file, image);
        } catch {
          URL.revokeObjectURL(image.src);
          errors.add('A photo could not be read. Choose a different file.');
        }
      }
      input.disabled = submit.disabled = false;
      sync(Array.from(errors).join(' '));
    }
    input.addEventListener('change', () => add(Array.from(input.files)));
    zone.addEventListener('dragover', event => { event.preventDefault(); zone.classList.add('dragging'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragging'));
    zone.addEventListener('drop', event => {
      event.preventDefault();
      zone.classList.remove('dragging');
      add(Array.from(event.dataTransfer.files));
    });
    function clear() {
      all('img', list).forEach(img => URL.revokeObjectURL(img.src));
      files.length = 0;
      list.replaceChildren();
      sync();
    }
    return { files, clear };
  }

  const info = $('.info-dialog');
  function openInfo(title, html) {
    $('#dialog-title', info).textContent = title;
    const copy = $('.dialog-copy', info);
    copy.innerHTML = html;
    info.showModal();
    info.scrollTop = 0;
    return copy;
  }
  $('.dialog-close', info).addEventListener('click', () => info.close());
  info.addEventListener('click', event => {
    const box = info.getBoundingClientRect();
    if (event.target === info && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) info.close();
  });
  all('[data-policy]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.policy === 'privacy') {
      openInfo('Privacy Policy', `
        <p>Orange Exteriors uses the contact details, address, project information and photos you send to respond to your request and prepare an estimate.</p>
        <p>Photo previews are created on your device. If you use an email draft, you decide when to send it. Please leave sensitive personal information out of your photos.</p>
        <p>Updates are optional. For privacy questions, to request a correction or to stop receiving updates, email <a href="mailto:${email}">${email}</a>.</p>`);
    } else {
      openInfo('Terms & Conditions', `
        <p>This website provides general information about exterior services. Submitting an enquiry does not book work or create a contract.</p>
        <p>Photo estimates depend on the details provided. A closer inspection may be necessary to confirm the scope and price. Review your written estimate and warranty terms before proceeding.</p>
        <p>Some exterior images are illustrations of finishes. Actual colour, material and texture will vary. Only send photos you have permission to share.</p>`);
    }
  }));

  // A mailto: link cannot attach files. Offer an unsent MIME message as well,
  // so a visitor using a compatible mail client can keep all selected photos.
  function base64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1].replace(/.{76}/g, '$&\r\n'));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  async function saveDraft(subject, body, photos) {
    const id = `OrangeExteriors_${Date.now()}`;
    const parts = ['X-Unsent: 1', `To: ${email}`, `Subject: ${subject}`, 'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${id}"`, '', `--${id}`,
      'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: 8bit', '', body];
    for (const file of photos) {
      const name = file.name.replace(/[^a-zA-Z0-9._ -]/g, '_');
      parts.push(`--${id}`, `Content-Type: ${file.type}; name="${name}"`, 'Content-Transfer-Encoding: base64',
        `Content-Disposition: attachment; filename="${name}"`, '', await base64(file));
    }
    parts.push(`--${id}--`, '');
    const link = document.createElement('a');
    link.download = 'Orange-Exteriors-request.eml';
    link.href = URL.createObjectURL(new Blob([parts.join('\r\n')], { type: 'message/rfc822' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  function offerEmail(type, data, photos) {
    const updates = type === 'updates';
    const subject = { estimate: 'Free photo estimate request', contact: 'Exterior project enquiry', updates: 'Email updates request' }[type];
    const lines = updates ? [`Please subscribe ${data.get('email')} to Orange Exteriors updates.`] : [
      type === 'estimate' ? 'I would like a free estimate.' : 'I have a question about my exterior.', '',
      `Name: ${data.get('name')}`, `Phone: ${data.get('phone')}`, `Email: ${data.get('email')}`
    ];
    if (data.get('address')) lines.push(`Address: ${data.get('address')}`);
    if (data.get('service')) lines.push(`Project: ${data.get('service')}`);
    if (data.get('description')) lines.push('', data.get('description'));
    const message = lines.join('\n').replace(/\r?\n/g, '\r\n');
    const copy = openInfo('Send your request by email', `
      <p><strong>Nothing has been sent yet.</strong> Open your email app, review the ${updates ? 'subscription request' : 'message'} and send it to ${email}.</p>
      ${photos.length ? '<p>Attach your photos manually in the email app, or download a draft with the photos included for a compatible desktop email app.</p>' : ''}
      <div class="button-row"><a class="button button-orange">Open Email App</a>
      ${photos.length ? '<button class="button button-navy" type="button">Download Draft with Photos</button>' : ''}</div>
      <small role="status"></small>`);
    $('a', copy).href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    const save = $('button', copy);
    if (save) save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        await saveDraft(subject, message, photos);
        $('small', copy).textContent = 'Open the .eml file in your mail app to review and send it.';
      } catch {
        $('small', copy).textContent = 'The draft could not be prepared. Please attach your photos manually.';
      } finally { save.disabled = false; }
    });
  }

  function validate(field) {
    const value = field.value.trim();
    const digits = value.replace(/\D/g, '');
    let warning = '';
    if (field.required && !value) warning = field.tagName === 'SELECT' ? 'Choose a project type.' : 'This field is required.';
    else if (field.type === 'tel' && (!/^\+?[\d\s().-]+$/.test(value) || digits.length < 10 || digits.length > 15)) warning = 'Include a valid area code and phone number.';
    else if (field.type === 'email' && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) warning = 'Enter a valid email address.';
    else if (field.name === 'description' && value.length < 5) warning = 'Please add a few details.';
    field.setAttribute('aria-invalid', String(Boolean(warning)));
    const label = field.closest('.field');
    if (label) $('.field-error', label).textContent = warning;
    return warning;
  }

  function connectForm(form) {
    const type = form.dataset.form;
    const status = $('.form-feedback', form);
    const submit = $('[type=submit]', form);
    const fields = all('input:not([type=file]), select, textarea', form);
    const picker = photoPicker(form);
    const service = $('select[name=service]', form);
    const requested = new URLSearchParams(location.search).get('service');
    if (service && requested && Array.from(service.options).some(option => option.value === requested)) service.value = requested;
    const feedback = (text, state = '') => {
      status.className = `form-feedback ${state}`;
      status.textContent = text;
    };
    form.noValidate = true;
    fields.forEach(field => field.addEventListener('input', () => {
      if (field.hasAttribute('aria-invalid')) validate(field);
      if (!form.hasAttribute('aria-busy')) feedback('');
    }));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const invalid = fields.filter(field => validate(field));
      if (invalid.length) {
        feedback(type === 'updates' ? 'Enter a valid email address.' : 'Please check the highlighted fields.', 'error');
        invalid[0].focus();
        return;
      }
      const data = new FormData();
      data.set('request_type', type);
      fields.forEach(field => data.set(field.name, field.value.trim()));
      if (service && service.value) data.set('service', service.selectedOptions[0].textContent);
      picker.files.forEach(file => data.append('photos', file, file.name));
      const draft = () => offerEmail(type, data, data.getAll('photos'));
      const endpoint = FORM_ENDPOINTS[type];
      if (!endpoint) {
        feedback('Email draft only. Send it in your email app to complete the request.');
        draft();
        return;
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);
      form.setAttribute('aria-busy', 'true');
      const controls = all('input, textarea, select, button', form);
      controls.forEach(control => { control.disabled = true; });
      feedback('Sending…');
      try {
        const result = await fetch(endpoint, {
          method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: controller.signal
        });
        const reply = result.status === 204 ? { ok: true } : await result.json();
        if (!result.ok || reply.error || reply.success === false || reply.ok === false ||
          (reply.ok !== true && reply.success !== true)) throw new Error('Unconfirmed submission');
        form.reset();
        picker.clear();
        fields.forEach(field => field.removeAttribute('aria-invalid'));
        feedback(type === 'updates' ? 'Thank you. Your subscription request was received.' : 'Thank you! We received your request and will be in touch.', 'success');
      } catch {
        feedback('We couldn’t confirm delivery. Please try again or ', 'error');
        const fallback = document.createElement('button');
        fallback.type = 'button';
        fallback.textContent = 'send by email';
        fallback.addEventListener('click', draft);
        status.append(fallback, '.');
      } finally {
        clearTimeout(timeout);
        controls.forEach(control => { control.disabled = false; });
        form.removeAttribute('aria-busy');
      }
    });
  }

  stickyHeader();
  backToTop();
  navigation();
  all('.project-section').forEach(projects);
  all('.comparison').forEach(comparisons);
  all('.reviews-section').forEach(reviews);
  all('form[data-form]').forEach(connectForm);
  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('reveal');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '35px' });
    all('main section:not(.hero) > .wrap').forEach(element => {
      if (element.getBoundingClientRect().top > innerHeight) observer.observe(element);
    });
  }
})();
