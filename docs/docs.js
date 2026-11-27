/* Pebble docs: the side navigation (one list for every page), copy buttons
   on code blocks, link anchors on headings, and the phone menu. */
(function () {
  'use strict';

  const NAV = [
    ['Start here', [
      ['index.html', 'Overview'],
      ['quickstart.html', 'Create a site from scratch'],
      ['ai.html', 'Write a site with an AI'],
      ['starters.html', 'Starter files'],
    ]],
    ['Reference', [
      ['site-json.html', 'site.json'],
      ['blocks.html', 'Block types'],
      ['layout.html', 'Sections & the 12-column grid'],
      ['design.html', 'Design system & custom CSS'],
      ['output.html', 'Published HTML & custom pages'],
    ]],
    ['Tools', [
      ['playground.html', 'Playground: check & preview'],
      ['troubleshooting.html', 'Troubleshooting'],
    ]],
  ];

  const here = location.pathname.split('/').pop() || 'index.html';
  const flat = NAV.flatMap(([, items]) => items);

  const nav = document.querySelector('[data-nav]');
  if (nav) {
    nav.innerHTML = NAV.map(([title, items]) => `<h4>${title}</h4>` + items.map(([href, label]) =>
      `<a href="${href}"${href === here ? ' aria-current="page"' : ''}>${label}</a>`).join('')).join('');
  }

  // Previous / next links at the bottom of the page
  const pager = document.querySelector('[data-pager]');
  const i = flat.findIndex(([href]) => href === here);
  if (pager && i >= 0) {
    const prev = flat[i - 1];
    const next = flat[i + 1];
    pager.innerHTML = (prev ? `<a class="prev" href="${prev[0]}"><small>Previous</small>${prev[1]}</a>` : '') +
      (next ? `<a class="next" href="${next[0]}"><small>Next</small>${next[1]}</a>` : '');
  }

  // Anchors on h2/h3 that have an id
  document.querySelectorAll('.content h2[id], .content h3[id]').forEach((h) => {
    const a = document.createElement('a');
    a.className = 'anchor';
    a.href = `#${h.id}`;
    a.textContent = '#';
    a.setAttribute('aria-label', 'Link to this section');
    h.appendChild(a);
  });

  // Copy buttons on code blocks
  document.querySelectorAll('.content pre').forEach((pre) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'copy';
    b.textContent = 'Copy';
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code') ? pre.querySelector('code').innerText : pre.innerText);
        b.textContent = 'Copied';
      } catch {
        b.textContent = 'Select and copy';
      }
      setTimeout(() => { b.textContent = 'Copy'; }, 1500);
    });
    pre.appendChild(b);
  });

  // Phone menu
  const toggle = document.querySelector('.nav-toggle');
  if (toggle) toggle.addEventListener('click', () => document.body.classList.toggle('nav-open'));
})();
