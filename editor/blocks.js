/* ==========================================================================
   Block editors: how each block type looks and is edited on the canvas
   (using the website's own classes, so the canvas looks like the site),
   and its fields in the Inspector.

   EDITORS[type] = {
     label, icon, hint,               // the Library tile
     View({ block }),                 // the canvas
     fields: [...],                   // the Inspector (see fields.js)
     regions?: ['header', 'footer'],  // where it may be used
   }
   ========================================================================== */

import { html, C, D, S, cx, Icon } from './lib.js';
import { store, updateBlock, updateSettings } from './store.js';
import { TextEditor, PlainEditor, Img, RenderedHtml, openMedia } from './fields.js';
import { uploadPhoto, reportPhotoError } from './sync.js';

const LINK_FIELD = (key, label, allowNone) => ({ key, label, type: 'link', allowNone });
const ALIGN_FIELD = (key, label = 'Position') => ({ key, type: 'segmented', label, options: [['left', 'Left', 'align-left'], ['center', 'Middle', 'align-center'], ['right', 'Right', 'align-right']] });
const RATIO_OPTIONS = [['', 'The layout’s own shape'], ['16/10', 'Wide (16:10)'], ['3/2', 'Photo (3:2)'], ['4/3', 'Classic (4:3)'], ['1/1', 'Square'], ['16/9', 'Cinema (16:9)'], ['3/4', 'Tall (3:4)']];
const categoryOptions = () => [['', 'All posts'], ...(store.site.settings.categories || []).map((c) => [c.slug, c.name])];
const DATE_FORMAT_OPTIONS = [['', 'The website’s date format'], ['long', '16 October 2026 (long)'], ['short', '16 Oct 2026 (short)'], ['numeric', '16/10/2026 (numbers)']];
const pageOptions = () => [['', 'Choose a page…'], ...store.site.pages.map((p) => [p.file, p.title])];

/** Typing: written into the tree without a repaint, one undo step per burst. */
const typing = (block, field) => (v) => updateBlock(block.id, { [field]: v }, { silent: true, coalesce: `type:${block.id}:${field}` });

/** A photo file dropped from the computer straight onto a photo block. */
function photoDrop(onPath) {
  return {
    onDragOver: (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); e.stopPropagation(); } },
    onDrop: async (e) => {
      const file = e.dataTransfer && e.dataTransfer.files[0];
      if (!file) return;
      e.preventDefault();
      e.stopPropagation();
      try { onPath(await uploadPhoto(file)); } catch (err) { reportPhotoError(err); }
    },
  };
}

function ChangePhoto({ current, onPick }) {
  return html`<button type="button" class="image-change" onClick=${() => openMedia(current, onPick)}><${Icon} name="refresh-cw" /><span>Change photo</span></button>`;
}

/** Website HTML made by the compiler for this block (menu, blog feed). */
const compiled = (block) => C.renderBlock(block, { site: store.site, file: store.ui.current, root: '', n: 0, indent: '' });

export const EDITORS = {
  text: {
    label: 'Text', icon: 'type', hint: 'Stories, titles, lists',
    View: ({ block }) => html`<section class="block block-text">
      <${TextEditor} id=${block.id} value=${block.data.html} onChange=${typing(block, 'html')} cls="block-text__content rich-text" placeholder="Click here and start typing…" />
    </section>`,
    fields: [
      { type: 'note', text: 'Click into the text to type. A toolbar appears with text styles, bold, underline, highlight and alignment.' },
      { type: 'note', text: 'How each text style looks is set for the whole website in Site Settings → Text styles.' },
    ],
  },

  image: {
    label: 'Photo', icon: 'image', hint: 'A picture',
    View({ block }) {
      const d = block.data;
      const set = (patch) => updateBlock(block.id, patch);
      const pick = (src) => set({ src });
      const cropped = d.ratio && d.ratio !== 'auto';
      const style = [d.radius !== '' && d.radius != null ? `--block-radius:${d.radius}px` : '', cropped ? `--ratio:${d.ratio}` : ''].filter(Boolean).join(';');
      if (!d.src) {
        return html`<figure class="block block-image image-editor" ...${photoDrop(pick)}>
          <button type="button" class="image-empty" onClick=${() => openMedia('', pick)}>
            <${Icon} name="image-plus" cls="icon--lg" /><strong>Add a photo</strong><small>Click to pick one of your photos or add a new one</small>
          </button></figure>`;
      }
      return html`<figure class=${cx('block block-image image-editor', { 'block-image--cropped': cropped })} style=${style} ...${photoDrop(pick)}>
        <div class="block-image__media">
          <${Img} src=${d.src} alt=${d.alt || d.caption || 'Photo'} />
          <${ChangePhoto} current=${d.src} onPick=${pick} />
          ${d.href ? html`<span class="image-linkbadge"><${Icon} name="link" /><span>Linked</span></span>` : null}
        </div>
        <${PlainEditor} id=${block.id} tag="figcaption" value=${d.caption} onChange=${typing(block, 'caption')} cls="block-image__caption image-caption" placeholder="Write a caption (optional)" />
      </figure>`;
    },
    fields: [
      { type: 'photo', key: 'src', label: 'Photo' },
      { key: 'ratio', type: 'select', label: 'Shape', options: [['auto', 'The photo’s own shape'], ['16/9', 'Wide (16:9)'], ['4/3', 'Classic (4:3)'], ['1/1', 'Square'], ['3/4', 'Tall (3:4)']] },
      { key: 'alt', type: 'text', label: 'Describe the photo', placeholder: 'e.g. Pink roses along a wooden fence', help: 'Read aloud to people who can’t see the photo, and used by search engines. If empty, the caption is used.' },
      LINK_FIELD('href', 'When someone clicks the photo, go to', 'Nowhere (no link)'),
      { key: 'lightbox', type: 'toggle', text: 'Click to enlarge (when there’s no link)' },
      { key: 'maxWidth', type: 'number', label: 'Largest width', min: 0, max: 2000, step: 10, unit: 'px', help: '0 = as wide as the block. A smaller photo sits in the middle unless you choose otherwise.' },
      ALIGN_FIELD('align', 'Position when narrower'),
      { key: 'radius', type: 'radius', label: 'Corner roundness' },
    ],
  },

  card: {
    label: 'Card', icon: 'layout-panel-top', hint: 'Photo, title and text',
    View({ block }) {
      const d = block.data;
      const pick = (src) => updateBlock(block.id, { src });
      const style = [d.bg ? `--card-bg:${d.bg}` : '', d.textColor ? `--card-text:${d.textColor}` : ''].filter(Boolean).join(';');
      return html`<article class=${cx('block block-card card-editor', d.border !== 'accent' && `block-card--${d.border}`)} style=${style} ...${photoDrop(pick)}>
        ${d.src
          ? html`<div class="block-card__media"><${Img} src=${d.src} /><${ChangePhoto} current=${d.src} onPick=${pick} /></div>`
          : html`<div class="block-card__media card-editor__nomedia"><button type="button" class="card-editor__addphoto" onClick=${() => openMedia('', pick)}><${Icon} name="image-plus" /><span>Add a photo</span></button></div>`}
        <div class="block-card__body">
          <${PlainEditor} id=${block.id} tag="h3" value=${d.title} onChange=${typing(block, 'title')} cls="block-card__title" placeholder="Card title" />
          <${TextEditor} id=${block.id} value=${d.html} onChange=${typing(block, 'html')} cls="block-card__text rich-text" placeholder="A few words…" />
          ${d.href ? html`<span class="block-card__link">${d.linkLabel || 'Read more'}</span>` : null}
        </div>
      </article>`;
    },
    fields: [
      { type: 'photo', key: 'src', label: 'Photo', removable: true },
      { key: 'bg', type: 'color', label: 'Background color', defaultLabel: 'White' },
      { key: 'textColor', type: 'color', label: 'Text color', defaultLabel: 'Normal' },
      { key: 'border', type: 'select', label: 'Border', options: [['accent', 'A colored line on top'], ['outline', 'A thin outline'], ['shadow', 'A soft shadow'], ['none', 'No border']] },
      LINK_FIELD('href', 'The card’s link goes to', 'No link'),
      { key: 'linkLabel', type: 'text', label: 'Link text', placeholder: 'Read more' },
      { key: 'linkWholeCard', type: 'toggle', text: 'The whole card is the link' },
      { key: 'layout', type: 'select', label: 'Look', options: [['stacked', 'Photo above the text'], ['overlay', 'Text on top of the photo (a tile)']] },
      { key: 'ratio', type: 'select', label: 'Photo shape', options: RATIO_OPTIONS },
    ],
  },

  button: {
    label: 'Button', icon: 'mouse-pointer-click', hint: 'A link to a page',
    View({ block }) {
      const d = block.data;
      return html`<div class=${`block block-button block-button--${d.align} button-editor`}>
        <${PlainEditor} id=${block.id} value=${d.label} onChange=${typing(block, 'label')} cls=${`block-button__link block-button__link--${d.style}`} placeholder="Button text" />
        ${d.href ? null : html`<span class="button-editor__hint">Choose where it goes in the panel on the right</span>`}
      </div>`;
    },
    fields: [
      { key: 'label', type: 'text', label: 'Button text' },
      LINK_FIELD('href', 'Goes to'),
      { key: 'style', type: 'select', label: 'Look', options: [['primary', 'Filled with the main color'], ['accent', 'Filled with the second color'], ['secondary', 'Outline only']] },
      { key: 'align', type: 'segmented', label: 'Position', options: [['left', 'Left', 'align-left'], ['center', 'Middle', 'align-center'], ['right', 'Right', 'align-right']] },
    ],
  },

  'blog-feed': {
    label: 'Blog posts', icon: 'newspaper', hint: 'Your latest posts',
    View({ block }) {
      if (!store.site.posts.length) {
        return html`<section class="block block-blog-feed"><div class="feed-editor__empty"><${Icon} name="newspaper" cls="icon--lg" />
          <strong>Your blog posts will appear here</strong><small>Write one from the Blog page in the list on the left.</small></div></section>`;
      }
      return html`<${RenderedHtml} cls="block-static feed-editor" html=${compiled(block)} />`;
    },
    fields: [
      { key: 'layout', type: 'select', label: 'Look', options: [['grid', 'Cards in a grid'], ['list', 'A list (photo on the right)'], ['tiles', 'Square tiles (title on the photo)']] },
      { key: 'category', type: 'select', label: 'Which posts', options: categoryOptions, help: 'Categories are set up in Site Settings → Blog categories.' },
      { key: 'limit', type: 'number', label: 'At most', min: 0, max: 100, unit: 'posts', help: '0 = all of them.' },
      { key: 'perPage', type: 'number', label: 'Per page', min: 0, max: 50, unit: 'posts', help: '0 = everything on one page. Otherwise Pebble makes extra pages (blog-page-2.html …) with page numbers.' },
      { key: 'groupBy', type: 'select', label: 'Headings between posts', options: [['none', 'None'], ['month', 'Per month'], ['year', 'Per year']] },
      { key: 'imageRatio', type: 'select', label: 'Photo shape', options: RATIO_OPTIONS },
      { key: 'showImage', type: 'toggle', text: 'Show the cover photo' },
      { key: 'showDate', type: 'toggle', text: 'Show the date' },
      { key: 'showCategory', type: 'toggle', text: 'Show the category' },
      { key: 'showExcerpt', type: 'toggle', text: 'Show the summary' },
      { key: 'showReadMore', type: 'toggle', text: 'Show a “Read more” link' },
      { key: 'readMoreLabel', type: 'text', label: '“Read more” text', placeholder: 'Read more' },
      { key: 'dateFormat', type: 'select', label: 'How dates look here', options: DATE_FORMAT_OPTIONS },
      { key: 'datePosition', type: 'select', label: 'Date', options: [['above', 'Above the title'], ['below', 'Below the title']] },
      { key: 'pagerStyle', type: 'select', label: 'Page numbers', options: [['words', '“Previous” and “Next” in words'], ['arrows', 'Arrows only (‹ ›)']] },
    ],
  },

  embed: {
    label: 'Embed code', icon: 'code', hint: 'For website helpers', advanced: true,
    // Never put the code into the editor's own page: it could read her login.
    View: ({ block }) => html`<div class="block block-embed embed-editor">
      <strong class="embed-editor__title"><${Icon} name="code" /><span>Custom code</span></strong>
      <span class="embed-editor__note">It runs on your published website, not here. Change it in the panel on the right.</span>
      ${block.data.code ? html`<code class="embed-editor__code">${block.data.code.slice(0, 160)}</code>` : null}
    </div>`,
    fields: [{
      key: 'code', type: 'code', label: 'Code to add to the page',
      warning: 'For website helpers only. Code copied from the internet can break your website or make it unsafe. If someone sent you this, make sure you trust them.',
    }],
  },

  'site-title': {
    label: 'Website name & logo', icon: 'badge', hint: 'Linked to your homepage', regions: ['header', 'footer'],
    View() {
      const s = store.site.settings;
      const b = s.branding;
      const rename = (v) => updateSettings((st) => { st.siteName = v || 'My website'; }, { silent: true, coalesce: 'site-name' });
      return html`<div class="block block-site-title"><div class="site-title">
        ${b.logo ? html`<${Img} cls="site-title__logo" src=${b.logo} style=${`height:${b.logoHeight}px`} />` : null}
        ${!b.logo || b.logoMode === 'logo-name' ? html`<${PlainEditor} id="site-name" value=${s.siteName} onChange=${rename} cls="site-title__name site-title-input" placeholder="Website name" />` : null}
      </div></div>`;
    },
    fields: [{ type: 'note', text: 'Your website’s name (and logo), linked to your homepage. Click the name to change it. Add a logo in Site Settings → Branding.' }],
  },

  menu: {
    label: 'Site menu', icon: 'menu', hint: 'Links to your pages', regions: ['header', 'footer'],
    View: ({ block }) => html`<${RenderedHtml} cls="block-static menu-editor" html=${compiled(block)} />`,
    fields: [
      { key: 'align', type: 'segmented', label: 'Position', options: [['left', 'Left', 'align-left'], ['center', 'Middle', 'align-center'], ['right', 'Right', 'align-right']] },
      { key: 'submenus', type: 'toggle', text: 'Show sub-pages in a drop-down' },
      { key: 'links', type: 'list', label: 'Extra links at the end', addLabel: 'Add a link', max: 6,
        item: [{ key: 'type', label: 'What', type: 'select', options: [['link', 'A link'], ['search', 'The search icon']] },
          { key: 'label', label: 'Text', show: (r) => r.type !== 'search' },
          { key: 'href', label: 'Goes to', placeholder: 'page.html or https://…', show: (r) => r.type !== 'search' },
          { key: 'style', label: 'Look', type: 'select', options: [['link', 'A normal link'], ['button', 'A button']], show: (r) => r.type !== 'search' },
          { key: 'icon', label: 'Icon', type: 'select', options: [['outline', 'Outline'], ['solid', 'Bold']], show: (r) => r.type === 'search' }],
        newItem: () => ({ type: 'link', label: '', href: '', style: 'button' }),
        help: 'For example a highlighted button to a page that isn’t in the menu, or the search icon (it needs a page with a search block showing the results). On phones the open menu shows a search box.' },
      { type: 'note', text: 'The menu shows the pages under “Main Menu” in the list on the left; sub-pages appear under their page. On phones it folds into a menu button.' },
    ],
  },

  spacer: {
    label: 'Spacer', icon: 'move-vertical', hint: 'Empty space',
    View: ({ block }) => html`<div class="block block-spacer spacer-editor" style=${`height:${block.data.height}px`}><span>${block.data.height} px</span></div>`,
    fields: [{ key: 'height', type: 'number', label: 'Height', min: 4, max: 400, step: 4, unit: 'px' }],
  },

  breadcrumb: {
    label: 'Breadcrumb', icon: 'chevrons-right', hint: 'Home » … » this page',
    View: ({ block }) => html`<${RenderedHtml} cls="block-static" html=${compiled(block)} />`,
    fields: [{ type: 'note', text: 'Shows where this page is: Home » its parent page » this page. Blog posts can get one automatically (Site Settings → Blog).' }],
  },

  search: {
    label: 'Search', icon: 'search', hint: 'A search box or the results',
    View({ block }) {
      if (block.data.mode === 'results') return html`<div class="block block-search search-editor"><${Icon} name="search" /><strong>Search results appear here</strong><small>Without JavaScript this page lists all posts.</small></div>`;
      const markup = compiled(block);
      if (!markup || /block-search--off/.test(markup)) return html`<div class="block block-search search-editor"><${Icon} name="search" /><strong>Search box</strong><small>It appears once a page has a search block showing the results (make a “Search” page for that).</small></div>`;
      return html`<${RenderedHtml} cls="block-static search-editor--box" html=${markup} />`;
    },
    fields: [
      { key: 'mode', type: 'select', label: 'What it shows', options: [['icon', 'A search icon that opens a box (for the header)'], ['box', 'A search box'], ['results', 'The search results (on a page of its own)']] },
      { key: 'placeholder', type: 'text', label: 'Text in the empty box', placeholder: 'Search…' },
      { key: 'icon', type: 'select', label: 'Icon', options: [['outline', 'Outline'], ['solid', 'Bold']] },
      { key: 'dateFormat', type: 'select', label: 'How dates look in the results', options: DATE_FORMAT_OPTIONS },
      { type: 'note', text: 'Make one page (e.g. “Search”) with a search block showing the results; every search box sends people there.' },
    ],
  },

  form: {
    label: 'Form', icon: 'mail', hint: 'A contact form',
    View: ({ block }) => html`<${RenderedHtml} cls="block-static form-editor" html=${compiled(block)} />`,
    fields: [
      { key: 'action', type: 'text', lazy: true, label: 'Form service address', placeholder: 'https://formspree.io/f/…', help: 'A website can’t send e-mail by itself. A free service such as Formspree or Web3Forms sends the messages to you: paste the address it gives you.' },
      { key: 'email', type: 'text', lazy: true, label: 'Or: your e-mail address', placeholder: 'you@example.com', help: 'Used only without a form service: the form then opens the visitor’s own e-mail program.' },
      { key: 'subject', type: 'text', label: 'Subject of the messages' },
      { key: 'fields', type: 'list', label: 'Fields', addLabel: 'Add a field', max: 20,
        item: [{ key: 'label', label: 'Label' }, { key: 'name', label: 'Name (no spaces)' },
          { key: 'type', label: 'Kind', type: 'select', options: [['text', 'Short text'], ['email', 'E-mail address'], ['tel', 'Phone number'], ['textarea', 'Long text'], ['checkbox', 'Tick box']] },
          { key: 'required', label: 'Must be filled in', type: 'toggle' },
          { key: 'role', label: 'Special', type: 'select', options: [['', 'Nothing special'], ['copy-to-sender', '“Send me a copy”']], show: (r) => r.type === 'checkbox' }],
        newItem: (rows) => ({ label: '', name: `field${rows.length + 1}`, type: 'text', required: false, placeholder: '', role: '' }),
        help: 'A “Send me a copy” box only shows with a form service. Formspree and Web3Forms send that copy through their auto-reply, which you switch on in their dashboard (a paid plan); it goes to the field named “email”.' },
      { key: 'labelPosition', type: 'select', label: 'Labels', options: [['top', 'Above the fields'], ['left', 'Next to the fields']] },
      { key: 'submitLabel', type: 'text', label: 'Button text', placeholder: 'Send' },
      { key: 'hidden', type: 'list', label: 'Hidden values (for the form service)', addLabel: 'Add a hidden value', max: 5,
        item: [{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value' }], newItem: () => ({ name: 'access_key', value: '' }), help: 'Some services need a key, e.g. Web3Forms: name access_key.' },
    ],
  },

  social: {
    label: 'Social links', icon: 'share-2', hint: 'Follow or share buttons',
    View({ block }) {
      const markup = compiled(block);
      if (!/social-link/.test(markup)) return html`<div class="block block-social social-editor"><${Icon} name="share-2" /><span>${block.data.mode === 'share' ? 'Share buttons need your website’s address (Site Settings → Website address).' : 'Add your social media links in the panel on the right.'}</span></div>`;
      return html`<${RenderedHtml} cls="block-static" html=${markup} />`;
    },
    fields: [
      { key: 'mode', type: 'select', label: 'Buttons', options: [['follow', 'Follow me (links to my pages)'], ['share', 'Share this page']] },
      { key: 'links', type: 'list', label: 'My pages (for “Follow me”)', addLabel: 'Add a link', max: 12,
        item: [{ key: 'network', label: 'Where', type: 'select', options: [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['x', 'X (Twitter)'], ['linkedin', 'LinkedIn'], ['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['pinterest', 'Pinterest'], ['mastodon', 'Mastodon'], ['whatsapp', 'WhatsApp'], ['email', 'E-mail'], ['rss', 'RSS'], ['website', 'Website']] },
          { key: 'url', label: 'Address', placeholder: 'https://…' }],
        newItem: () => ({ network: 'facebook', url: '' }) },
      { key: 'networks', type: 'list', label: 'Share on (for “Share this page”)', addLabel: 'Add', max: 5,
        item: [{ key: 'network', label: 'Where', type: 'select', options: [['facebook', 'Facebook'], ['x', 'X (Twitter)'], ['linkedin', 'LinkedIn'], ['whatsapp', 'WhatsApp'], ['email', 'E-mail']] }],
        newItem: () => ({ network: 'whatsapp' }), fromValue: (v) => (v || []).map((network) => ({ network })), toValue: (rows) => rows.map((r) => r.network) },
      { key: 'label', type: 'text', label: 'Text before the buttons', placeholder: 'Share:' },
      ALIGN_FIELD('align'),
    ],
  },
};

/** May this block be added to the doc on the canvas? */
export function allowedHere(type) {
  const kind = S.docKind(store.site, store.ui.current);
  const regions = EDITORS[type].regions;
  if (regions) return regions.includes(kind);
  if (type === 'blog-feed') return kind === 'page' || kind === 'post';
  return true;
}

export const LIBRARY_GROUPS = [
  ['Basics', ['text', 'image', 'card', 'button', 'spacer']],
  ['Blog', ['blog-feed', 'breadcrumb', 'search']],
  ['Contact & sharing', ['form', 'social']],
  ['Website parts', ['site-title', 'menu']],
  ['For website helpers', ['embed']],
];

export { D };
