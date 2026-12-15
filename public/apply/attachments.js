'use strict';

// Files are combined on the applicant's device. Only Submit sends the resulting PDF and photo to the Foundation.
const SUPPORTING_ACCEPT = 'application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png';
const SUPPORTING_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const SUPPORTING_TYPE_ALIASES = { 'image/jpg': 'image/jpeg', 'image/pjpeg': 'image/jpeg', 'image/x-png': 'image/png', 'application/x-pdf': 'application/pdf' };
const SUPPORTING_EXTENSIONS = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const MAX_SUPPORTING_FILES = 8;
const MAX_SUPPORTING_FILE_BYTES = 5000000;
const MAX_SUPPORTING_TOTAL_BYTES = 15000000;
const SUPPORTING_COUNT_MESSAGE = 'Choose up to eight supporting files.';
const SUPPORTING_TYPE_MESSAGE = 'Supporting files must be PDF, JPG, or PNG.';
const SUPPORTING_SIZE_MESSAGE = 'Keep each supporting file under 5 MB and all supporting files under 15 MB.';
// The application's own pages (photo, cover letter, form, continuation) use up to about 10 of the packet's 100 pages.
const MAX_ATTACHMENT_PAGES = 90;
const MAX_PACKET_PAGES = 100;
// The server refuses a completed PDF over 20 MB.
const MAX_PACKET_BYTES = 20 * 1024 * 1024;

// Some browsers report an empty or generic type (common for cloud and shared folders), so fall back to the extension.
function supportingFileType(file) {
  const declared = String(file?.type || '').toLowerCase();
  if (SUPPORTING_TYPES.includes(declared)) return declared;
  if (SUPPORTING_TYPE_ALIASES[declared]) return SUPPORTING_TYPE_ALIASES[declared];
  const extension = /\.([a-z0-9]+)$/i.exec(String(file?.name || ''))?.[1]?.toLowerCase();
  return SUPPORTING_EXTENSIONS[extension] || '';
}

function validateAttachments(files) {
  const list = Array.from(files || []);
  if (list.length > MAX_SUPPORTING_FILES) throw new Error(SUPPORTING_COUNT_MESSAGE);
  let total = 0;
  for (const file of list) {
    if (!supportingFileType(file)) throw new Error(SUPPORTING_TYPE_MESSAGE);
    total += file.size;
    if (file.size > MAX_SUPPORTING_FILE_BYTES || total > MAX_SUPPORTING_TOTAL_BYTES) throw new Error(SUPPORTING_SIZE_MESSAGE);
  }
}

function joinNames(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function damagedPdfMessage(name) {
  return `${name} looks damaged or incomplete. Download or save it again, then upload the new copy.`;
}

function isEncryptedPdfError(error) {
  const lib = window.PDFLib;
  return Boolean((lib?.EncryptedPDFError && error instanceof lib.EncryptedPDFError) || /\bis encrypted\b/i.test(String(error?.message || '')));
}

// Load a supporting PDF and make sure every page its page tree lists can be read. Problems become messages the student can act on.
async function loadSupportingPdf(name, bytes) {
  const lib = window.PDFLib;
  let source;
  try { source = await lib.PDFDocument.load(bytes); }
  catch (error) {
    if (isEncryptedPdfError(error)) throw new Error(`${name} has security settings that stop it from being added to your packet. Open it, choose Print, then Save as PDF (or Microsoft Print to PDF), and upload the new copy.`);
    throw new Error(`Could not read ${name}. Use an unlocked PDF, JPG, or PNG.`);
  }
  let pages;
  try { pages = source.getPageCount(); }
  catch { throw new Error(`Could not read ${name}. Save or print it as a new PDF, then upload that copy.`); }
  let listed = NaN;
  try { listed = source.catalog.Pages().Count().asNumber(); } catch { /* No usable page count: rely on the pages that can be read. */ }
  if (pages < 1 || listed > pages) throw new Error(damagedPdfMessage(name));
  return source;
}

// The camera orientation (1 to 8) stored in a JPEG's EXIF block, or 1 when there is none.
function jpegOrientation(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let offset = 2;
  while (offset + 4 <= b.length) {
    if (b[offset] !== 0xff) return 1;
    const marker = b[offset + 1];
    if (marker === 0xff) { offset += 1; continue; }
    if (marker === 0xd9 || marker === 0xda) return 1;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
    const length = (b[offset + 2] << 8) | b[offset + 3];
    const end = offset + 2 + length;
    if (length < 2 || end > b.length) return 1;
    if (marker === 0xe1 && length >= 16 && String.fromCharCode(b[offset + 4], b[offset + 5], b[offset + 6], b[offset + 7]) === 'Exif' && b[offset + 8] === 0 && b[offset + 9] === 0) {
      const tiff = offset + 10;
      const little = b[tiff] === 0x49 && b[tiff + 1] === 0x49;
      if (!little && !(b[tiff] === 0x4d && b[tiff + 1] === 0x4d)) return 1;
      const u16 = at => (at < tiff || at + 2 > end ? -1 : little ? b[at] | (b[at + 1] << 8) : (b[at] << 8) | b[at + 1]);
      const u32 = at => (at < tiff || at + 4 > end ? -1 : (little ? (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16)) + b[at + 3] * 16777216 : (b[at] * 16777216) + ((b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3])));
      if (u16(tiff + 2) !== 42) return 1;
      const first = u32(tiff + 4);
      if (first < 8) return 1;
      const ifd = tiff + first;
      const count = u16(ifd);
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (entry + 12 > end) return 1;
        if (u16(entry) === 0x0112) {
          const value = u16(entry + 8);
          return value >= 1 && value <= 8 ? value : 1;
        }
      }
      return 1;
    }
    offset = end;
  }
  return 1;
}

// A supporting image fills as much of a 540x720 area on its own Letter page as it can, upright the way photo apps show it.
function drawSupportingImage(packet, picture, orientation = 1) {
  const page = packet.addPage([612, 792]);
  const lib = window.PDFLib;
  const canTurn = orientation >= 2 && orientation <= 8 && typeof page.node?.newXObject === 'function' && typeof page.pushOperators === 'function'
    && ['pushGraphicsState', 'concatTransformationMatrix', 'drawObject', 'popGraphicsState'].every(name => typeof lib?.[name] === 'function');
  const turned = canTurn && orientation >= 5;
  const shownWidth = turned ? picture.height : picture.width;
  const shownHeight = turned ? picture.width : picture.height;
  const scale = Math.min(540 / shownWidth, 720 / shownHeight);
  const width = shownWidth * scale;
  const height = shownHeight * scale;
  const x = (612 - width) / 2;
  const y = (792 - height) / 2;
  if (!canTurn) {
    page.drawImage(picture, { x, y, width, height });
    return page;
  }
  // Each matrix maps the stored image onto the upright box, following the EXIF orientation (2 to 8: mirrored and/or turned).
  const matrix = {
    2: [-width, 0, 0, height, x + width, y],
    3: [-width, 0, 0, -height, x + width, y + height],
    4: [width, 0, 0, -height, x, y + height],
    5: [0, -height, -width, 0, x + width, y + height],
    6: [0, -height, width, 0, x, y + height],
    7: [0, height, width, 0, x, y],
    8: [0, height, -width, 0, x + width, y],
  }[orientation];
  const name = page.node.newXObject('Image', picture.ref);
  page.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(...matrix), lib.drawObject(name), lib.popGraphicsState());
  return page;
}

// Packet over the size or page limit. The same text shows beside the button that was pressed and at the top of the Step 2 card,
// so it does not point to a step. Over 20 MB: name the largest PNG images, which take extra room in the packet.
function packetSizeMessage(size, list) {
  const lead = `Your completed packet would be ${formatFileSize(size)}, and the limit is 20 MB.`;
  const pngs = list.filter(file => supportingFileType(file) === 'image/png').sort((a, b) => b.size - a.size).map(file => file.name);
  if (!pngs.length) return `${lead} Replace your largest supporting files with smaller copies, then try again.`;
  return `${lead} PNG images take extra room in the packet. Save ${joinNames(pngs.slice(0, 3))} as JPG or PDF, then add the new ${pngs.length === 1 ? 'copy in its place' : 'copies in their place'}.`;
}

// Over the page limit: name the longest documents (ties keep row order). It asks for shorter copies, not removal, because each
// document below it has a Remove button that takes out the whole document.
function packetPagesMessage(total, list) {
  const longest = list.filter(file => file.pages > 1).sort((a, b) => b.pages - a.pages).slice(0, 2).map(file => `${file.name} (${pageCountText(file.pages)})`);
  const named = longest.length ? ` Your longest ${longest.length === 1 ? 'document is' : 'documents are'} ${joinNames(longest)}.` : '';
  return `Your completed packet would have ${total} pages, and the limit is ${MAX_PACKET_PAGES}.${named} Upload shorter copies with only the pages that are needed, then try again.`;
}

async function appendAttachments(bytes, files) {
  const list = Array.from(files || []);
  validateAttachments(list);
  if (!list.length) {
    // No documents to add, which happens when every required document was explained. The application's own pages must still fit the
    // packet's page limit; without files, only a very long Additional Information answer can pass it.
    const pages = (await PDFLib.PDFDocument.load(bytes)).getPageCount();
    if (pages > MAX_PACKET_PAGES) throw new Error(`Your completed packet would have ${pages} pages, and the limit is ${MAX_PACKET_PAGES}. Shorten your answer in the Additional Information section, then try again.`);
    return bytes;
  }
  const { PDFDocument, PDFName } = PDFLib;
  const packet = await PDFDocument.load(bytes);
  // Documents prepared in Step 2 carry their page counts, so an over-long packet is reported with its length before it is built.
  if (list.every(file => Number.isFinite(file.pages))) {
    const total = packet.getPageCount() + list.reduce((sum, file) => sum + file.pages, 0);
    if (total > MAX_PACKET_PAGES) throw new Error(packetPagesMessage(total, list));
  }
  for (const file of list) {
    const type = supportingFileType(file);
    let buffer;
    try {
      buffer = file.bytes ? file.bytes : await file.arrayBuffer();
    } catch {
      throw new Error(`Could not read ${file.name}. Please re-select your supporting documents in Step 2 and try again.`);
    }
    if (type === 'application/pdf') {
      const source = await loadSupportingPdf(file.name, buffer);
      if (source.getPageCount() > 30) throw new Error('Each supporting PDF may contain up to 30 pages.');
      const form = source.getForm();
      if (form.getFields().some(field => field instanceof PDFLib.PDFSignature)) {
        throw new Error(`${file.name} has a certificate signature. Upload a readable PDF copy so it can be included in the one application packet; retain the signed original.`);
      }
      if (form.getFields().length) form.flatten();
      for (const page of source.getPages()) page.node.delete(PDFName.of('Annots'));
      const copied = await packet.copyPages(source, source.getPageIndices());
      if (!copied.length) throw new Error(damagedPdfMessage(file.name));
      for (const page of copied) packet.addPage(page);
    } else {
      let picture;
      try { picture = type === 'image/png' ? await packet.embedPng(buffer) : await packet.embedJpg(buffer); }
      catch { throw new Error(`Could not read ${file.name}. Choose a valid JPG or PNG image.`); }
      drawSupportingImage(packet, picture, type === 'image/jpeg' ? jpegOrientation(buffer) : 1);
    }
    if (packet.getPageCount() > MAX_PACKET_PAGES) throw new Error('The completed packet may contain up to 100 pages.');
  }
  const out = await packet.save();
  if (out.length > MAX_PACKET_BYTES) throw new Error(packetSizeMessage(out.length, list));
  return out;
}

// Recognise the real format from the first bytes, so a renamed file is handled as what it actually is.
function sniffSupportingType(bytes) {
  if (!bytes || bytes.length < 5) return '';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  const end = Math.min(bytes.length - 5, 1024);
  for (let i = 0; i <= end; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d) return 'application/pdf';
  }
  return '';
}

// Run the packet builder's checks as soon as a file is chosen, so a problem shows beside that document right away.
// Returns the pages the file adds to the packet and the room it takes there (PNG images are stored larger than the file itself).
async function inspectSupportingFile(name, type, bytes) {
  const lib = window.PDFLib;
  if (!lib?.PDFDocument) return null;
  if (type === 'application/pdf') {
    const source = await loadSupportingPdf(name, bytes);
    const pages = source.getPageCount();
    if (pages > 30) throw new Error(`${name} was not added. Each supporting PDF may contain up to 30 pages.`);
    let form;
    let fields;
    try {
      form = source.getForm();
      fields = form.getFields();
    } catch {
      throw new Error(`Could not prepare ${name}. Save or print it as a new PDF, then upload that copy.`);
    }
    if (fields.some(field => field instanceof lib.PDFSignature)) {
      throw new Error(`${name} has a certificate signature. Upload a readable PDF copy so it can be included in the one application packet; retain the signed original.`);
    }
    if (fields.length) {
      try { form.flatten(); }
      catch { throw new Error(`Could not prepare ${name}. Save or print it as a new PDF, then upload that copy.`); }
    }
    return { pages, packetBytes: bytes.length };
  }
  let packetBytes = bytes.length;
  try {
    const scratch = await lib.PDFDocument.create();
    if (type === 'image/png') {
      await scratch.embedPng(bytes);
      packetBytes = Math.max(packetBytes, (await scratch.save({ addDefaultPage: false })).length);
    } else {
      await scratch.embedJpg(bytes);
    }
  } catch {
    throw new Error(`Could not read ${name}. Choose a valid JPG or PNG image.`);
  }
  return { pages: 1, packetBytes };
}

// Step 2: one row per required document. Files stay in this browser's memory and are never saved in drafts. The personal essay, the
// recommendation letter and the school document must be provided: their rows take a file (or the "inside a file" choice) and nothing
// else. Only the FAFSA Submission Summary row can carry the student's explanation of why the document is missing instead, because a
// student who filed the FAFSA may still be waiting for it; that text is an answer and is saved with the other answers.
const DOCUMENT_SLOTS = [
  { id: 'essay', label: 'Personal essay', sub: '1 to 2 pages', short: 'Personal essay' },
  { id: 'recommendation', label: 'Letter of recommendation', sub: 'From someone outside Fox Chapel Golf Club. Letters from Club personnel do not qualify.', short: 'Recommendation letter' },
  { id: 'school', label: 'School acceptance letter, financial aid offer, or cost of attendance estimate', sub: '', short: 'School acceptance, aid offer or cost estimate' },
  { id: 'fafsa', label: 'FAFSA Submission Summary', sub: 'Only the first two pages, showing your Student Aid Index', short: 'FAFSA Submission Summary' },
];
const DOCUMENT_SLOT_IDS = Object.freeze(DOCUMENT_SLOTS.map(slot => slot.id));
// The rows that offer "I can't provide this document". Every other row needs its document.
const EXPLAINABLE_SLOT_IDS = Object.freeze(['fafsa']);
const slotExplainable = id => EXPLAINABLE_SLOT_IDS.includes(id);
// Each row's explanation box is a form control named missing_doc_<row> and tied to the application form by its form attribute, so
// saved progress, backup files and restore treat it like any other answer. The box on the page is the one place the text is kept.
const EXPLAIN_MAX_LENGTH = 500;
const explainFieldName = id => `missing_doc_${id}`;
// insideHeld remembers an "inside a file I already added" choice that was set aside while the FAFSA row (and its files) was hidden.
// explainOpen is true while the student has the explanation box open with nothing typed in it yet.
const documentState = Object.fromEntries(DOCUMENT_SLOTS.map(slot => [slot.id, { files: [], inside: false, insideHeld: false, explainOpen: false, error: '', errorKind: '' }]));
let documentEls = {};
let documentsRoot = null;
let documentStatusNote = null;
let fafsaRequired = false;
let documentsDisabled = false;

function makeElement(tag, attributes = {}, text = '') {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) continue;
    if (name === 'className') element.className = value;
    else element.setAttribute(name, value === true ? '' : String(value));
  }
  if (text) element.textContent = text;
  return element;
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function setDescribedBy(element, id, include) {
  const ids = (element.getAttribute('aria-describedby') || '').split(/\s+/).filter(token => token && token !== id);
  if (include) ids.push(id);
  if (ids.length) element.setAttribute('aria-describedby', ids.join(' '));
  else element.removeAttribute('aria-describedby');
}

function formatFileSize(bytes) {
  return bytes >= 1000000 ? `${(bytes / 1000000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

function pageCountText(pages) {
  return `${pages} ${pages === 1 ? 'page' : 'pages'}`;
}

function supportingFileKey(file) {
  return `${file.name}|${file.size}|${file.lastModified ?? ''}`;
}

function slotShortLabel(id) {
  return DOCUMENT_SLOTS.find(slot => slot.id === id)?.short || '';
}

function slotApplies(id) {
  return id !== 'fafsa' || fafsaRequired;
}

function otherSlotsHaveFiles(id) {
  return DOCUMENT_SLOT_IDS.some(other => other !== id && slotApplies(other) && documentState[other].files.length > 0);
}

function insideCounts(id) {
  return documentState[id].inside && otherSlotsHaveFiles(id);
}

// What the student typed to explain a missing document, read from the box itself and tidied the way the printed form tidies text, so a
// box that holds only spaces or invisible characters does not count as an explanation.
function explanationText(id) {
  return String(documentEls[id]?.explain?.value || '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/g, ' ')
    .replace(/(?!\u00ad)\p{Cf}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// A document can be explained as missing only in a row that allows it, and only while that row has no file and is not marked as inside
// another file.
function explainOffered(id) {
  return slotExplainable(id) && slotApplies(id) && !documentState[id].files.length && !insideCounts(id);
}

// A file, or the "inside a file" choice, always wins over an explanation. The typed text stays in its box and counts again if the
// file is removed, but while the document is there it is not saved with the answers (see supersededExplanations).
function slotExplained(id) {
  return slotExplainable(id) && !documentState[id].files.length && !insideCounts(id) && explanationText(id).length > 0;
}

// The rows whose explanation stands in for a document right now.
function liveExplanationRows() {
  return DOCUMENT_SLOT_IDS.filter(id => slotApplies(id) && slotExplained(id)).join(',');
}

// The box grows with what is typed, so the explanation shows without scrolling inside the box, also on a narrow phone. The upper
// bound only guards against a runaway height; 500 characters stay under it at any screen width the form supports.
function fitExplainHeight(box) {
  if (!box.getClientRects().length) return;
  box.style.height = 'auto';
  box.style.height = `${Math.min(Math.max(box.scrollHeight + 2, 76), 1400)}px`;
}

// The student opened the explanation box and has not typed in it yet.
function explainPending(id) {
  return explainOffered(id) && documentState[id].explainOpen && !explanationText(id);
}

function slotSatisfied(id) {
  const slot = documentState[id];
  if (limitSlot() === id) return false;
  return slot.files.length > 0 || insideCounts(id) || slotExplained(id);
}

function slotListText(ids) {
  return joinNames(ids.map(slotShortLabel));
}

// The room a file takes in the packet: its own size, or more for a PNG image (measured when it was added).
function supportingPacketSize(entry) {
  return Math.max(entry.size, entry.packetSize || 0);
}

// Unique files across the rows that apply, in row order. A file chosen in two rows counts once.
function includedSupportingEntries() {
  const seen = new Set();
  const list = [];
  for (const id of DOCUMENT_SLOT_IDS) {
    if (!slotApplies(id)) continue;
    for (const entry of documentState[id].files) {
      if (seen.has(entry.key)) continue;
      seen.add(entry.key);
      list.push(entry);
    }
  }
  return list;
}

function supportingLimitProblem() {
  const included = includedSupportingEntries();
  if (included.length > MAX_SUPPORTING_FILES) return SUPPORTING_COUNT_MESSAGE;
  if (included.reduce((sum, entry) => sum + supportingPacketSize(entry), 0) > MAX_SUPPORTING_TOTAL_BYTES) return SUPPORTING_SIZE_MESSAGE;
  if (included.reduce((sum, entry) => sum + (entry.pages || 0), 0) > MAX_ATTACHMENT_PAGES) return `Your documents add up to more than ${MAX_ATTACHMENT_PAGES} pages.`;
  return '';
}

// Adding files is checked against every limit, so the files that apply can only go over one when the FAFSA row comes back with its
// files. Until a file is removed, that row is not done and shows the problem, so the summary and Review send the student there.
function limitSlot() {
  if (!supportingLimitProblem()) return '';
  if (slotApplies('fafsa') && documentState.fafsa.files.length) return 'fafsa';
  return [...DOCUMENT_SLOT_IDS].reverse().find(id => slotApplies(id) && documentState[id].files.length) || '';
}

function limitMessageFor(id) {
  return limitSlot() === id ? `${supportingLimitProblem()} Remove a file to continue.` : '';
}

// Refusal for a file that would take the supporting files past 15 MB. When PNG images (which take more room in the packet than
// their file size) are the reason, say so and name the PNG files to save as JPG or PDF.
function supportingSizeRefusal(name, entries, extra = null) {
  const raw = entries.reduce((sum, item) => sum + item.size, 0) + (extra?.size || 0);
  const inflated = entries.filter(item => supportingPacketSize(item) > item.size * 1.1).map(item => item.name);
  if (extra?.png && !inflated.includes(name)) inflated.push(name);
  if (!inflated.length || raw > MAX_SUPPORTING_TOTAL_BYTES) return `${name} was not added. ${SUPPORTING_SIZE_MESSAGE}`;
  return `${name} was not added. All supporting files must fit in 15 MB, and PNG images take more room in the packet than their file size. Save ${joinNames(inflated)} as JPG or PDF, then add the new ${inflated.length === 1 ? 'copy' : 'copies'}.`;
}

// Checked once a file has been read: the pages and packet room of every file that applies, including this one.
function supportingRoomProblem(entry) {
  const included = includedSupportingEntries();
  if (!included.includes(entry)) return '';
  const pages = included.reduce((sum, item) => sum + (item.pages || 0), 0);
  if (pages > MAX_ATTACHMENT_PAGES) return `${entry.name} was not added. Your documents would add up to ${pages} pages, and the packet has room for ${MAX_ATTACHMENT_PAGES}. Upload only the pages that are needed.`;
  if (included.reduce((sum, item) => sum + supportingPacketSize(item), 0) <= MAX_SUPPORTING_TOTAL_BYTES) return '';
  return supportingSizeRefusal(entry.name, included);
}

function sameBytes(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function preparedSupportingFiles() {
  const included = [];
  for (const id of DOCUMENT_SLOT_IDS) {
    if (!slotApplies(id)) continue;
    for (const entry of documentState[id].files) {
      if (!entry.bytes) continue;
      if (included.some(item => item.entry.key === entry.key && sameBytes(item.entry.bytes, entry.bytes))) continue;
      included.push({ entry, slot: id });
    }
  }
  return included.map(({ entry, slot }) => ({ name: entry.name, type: entry.type, size: entry.size, bytes: entry.bytes, slot, pages: entry.pages }));
}

function duplicateSlotOf(id, entry) {
  for (const other of DOCUMENT_SLOT_IDS) {
    if (other === id) return '';
    if (slotApplies(other) && documentState[other].files.some(item => item.key === entry.key)) return other;
  }
  return '';
}

// explanation is true when the change is typing in a row's explanation box, which the form treats as an answer and not as a file change.
// explanationFlipped is true when a file change made an explanation start or stop standing in for a document. That changes what is
// printed on the signed form, so the form asks for the signatures again and saves the answers.
function announceAttachments(slot, explanation = false, explanationFlipped = false) {
  window.dispatchEvent(new CustomEvent('fcgc-attachments-changed', {
    detail: { slot: slot || null, explanation: Boolean(explanation), explanationFlipped: Boolean(explanationFlipped) },
  }));
}

// An empty explanation box was opened or closed. The row is missing its document either way, so nothing in the packet changed: the form
// only refreshes its messages and its checklist, and leaves the prepared packet and the consent tick alone.
function announceExplainView(slot) {
  window.dispatchEvent(new CustomEvent('fcgc-attachments-changed', { detail: { slot: slot || null, view: true } }));
}

function setSlotProblem(id, message, kind) {
  documentState[id].error = message;
  documentState[id].errorKind = message ? kind : '';
}

// "Inside a file I already added" only makes sense while another row still has a file. Returns the rows whose choice was cleared.
function normalizeInsideChoices() {
  const cleared = [];
  for (const id of DOCUMENT_SLOT_IDS) {
    if (documentState[id].inside && !otherSlotsHaveFiles(id)) {
      documentState[id].inside = false;
      cleared.push(id);
    }
  }
  return cleared;
}

function insideClearedNote(cleared, reason = '') {
  if (!cleared.length) return '';
  return `${slotListText(cleared)} ${cleared.length === 1 ? 'is' : 'are'} no longer marked as inside another file${reason}.`;
}

function addSupportingFiles(id, fileList) {
  const slot = documentState[id];
  const files = Array.from(fileList || []);
  if (!slot || !files.length || documentsDisabled || !slotApplies(id)) return;
  const liveBefore = liveExplanationRows();
  const added = [];
  const refused = [];
  const notes = [];
  for (const file of files) {
    const name = file.name || 'This file';
    const key = supportingFileKey(file);
    if (slot.files.some(entry => entry.key === key)) {
      notes.push(`${name} is already added here.`);
      continue;
    }
    const type = supportingFileType(file);
    if (!type) {
      refused.push(`${name} was not added. ${SUPPORTING_TYPE_MESSAGE}`);
      continue;
    }
    if (!file.size) {
      refused.push(`${name} was not added because the file is empty.`);
      continue;
    }
    const included = includedSupportingEntries();
    if (!included.some(entry => entry.key === key)) {
      const total = included.reduce((sum, entry) => sum + supportingPacketSize(entry), 0);
      if (file.size > MAX_SUPPORTING_FILE_BYTES) {
        refused.push(`${name} was not added. ${SUPPORTING_SIZE_MESSAGE}`);
        continue;
      }
      if (total + file.size > MAX_SUPPORTING_TOTAL_BYTES) {
        refused.push(supportingSizeRefusal(name, included, { size: file.size, png: type === 'image/png' }));
        continue;
      }
      if (included.length >= MAX_SUPPORTING_FILES) {
        refused.push(`${name} was not added. ${SUPPORTING_COUNT_MESSAGE}`);
        continue;
      }
    }
    const entry = { key, name, type, size: file.size, bytes: null, ready: null, chip: null, pages: 0, pagesKnown: false, packetSize: 0 };
    slot.files.push(entry);
    added.push(entry);
    entry.ready = loadSupportingEntry(id, entry, file);
  }
  if (added.length) Object.assign(slot, { inside: false, insideHeld: false, explainOpen: false });
  setSlotProblem(id, refused.join(' '), 'file');
  const summary = added.length ? [`Added ${added.map(entry => entry.name).join(', ')} to ${slotShortLabel(id)}.`] : [];
  documentStatusNote = { text: [...summary, ...refused, ...notes].join(' '), error: refused.length > 0 };
  renderDocuments();
  announceAttachments(id, false, liveBefore !== liveExplanationRows());
}

async function loadSupportingEntry(id, entry, file) {
  let failure = '';
  try {
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); }
    catch { throw new Error(`Could not read ${entry.name}. Please choose it again.`); }
    const actual = sniffSupportingType(bytes);
    if (actual) entry.type = actual;
    else if (entry.type !== 'application/pdf') throw new Error(`Could not read ${entry.name}. Choose a valid JPG or PNG image.`);
    const info = await inspectSupportingFile(entry.name, entry.type, bytes);
    entry.pages = info?.pages || 1;
    entry.pagesKnown = Boolean(info?.pages);
    entry.packetSize = Math.max(entry.size, info?.packetBytes || 0);
    if (documentState[id].files.includes(entry)) {
      const room = supportingRoomProblem(entry);
      if (room) throw new Error(room);
    }
    entry.bytes = bytes;
  } catch (error) {
    failure = error instanceof Error ? error.message : `Could not read ${entry.name}. Please choose it again.`;
  }
  const slot = documentState[id];
  if (!slot.files.includes(entry)) return;
  if (!failure) {
    renderDocuments();
    return;
  }
  const liveBefore = liveExplanationRows();
  slot.files.splice(slot.files.indexOf(entry), 1);
  const cleared = normalizeInsideChoices();
  setSlotProblem(id, [slot.errorKind === 'file' ? slot.error : '', failure].filter(Boolean).join(' '), 'file');
  documentStatusNote = { text: [failure, insideClearedNote(cleared)].filter(Boolean).join(' '), error: true };
  renderDocuments();
  announceAttachments(id, false, liveBefore !== liveExplanationRows());
}

function removeSupportingFile(id, entry) {
  const slot = documentState[id];
  const index = slot.files.indexOf(entry);
  if (index < 0 || documentsDisabled) return;
  const hadFocus = Boolean(documentEls[id]?.chips.contains(document.activeElement));
  const liveBefore = liveExplanationRows();
  slot.files.splice(index, 1);
  setSlotProblem(id, '', '');
  const cleared = normalizeInsideChoices();
  documentStatusNote = { text: [`Removed ${entry.name}.`, insideClearedNote(cleared)].filter(Boolean).join(' '), error: false };
  renderDocuments();
  if (hadFocus) {
    const next = slot.files[Math.min(index, slot.files.length - 1)];
    (next?.chip?.querySelector('button') || documentEls[id].input).focus();
  }
  announceAttachments(id, false, liveBefore !== liveExplanationRows());
}

function setInsideChoice(id, checked) {
  const slot = documentState[id];
  if (!slot || documentsDisabled) return;
  const liveBefore = liveExplanationRows();
  slot.inside = Boolean(checked) && !slot.files.length && otherSlotsHaveFiles(id);
  slot.insideHeld = false;
  if (slot.inside) {
    setSlotProblem(id, '', '');
    slot.explainOpen = false;
  }
  documentStatusNote = {
    text: slot.inside ? `${slotShortLabel(id)} is marked as inside a file you already added.` : `${slotShortLabel(id)} is no longer marked as inside another file.`,
    error: false,
  };
  renderDocuments();
  announceAttachments(id, false, liveBefore !== liveExplanationRows());
}

// "I can't provide this document" opens the explanation box. Once something is typed the box stays open, because what the student
// typed is never hidden or cleared for them; pressing the button again then goes back to the box.
function toggleExplain(id) {
  const slot = documentState[id];
  const els = documentEls[id];
  if (!slot || !els || documentsDisabled || !explainOffered(id)) return;
  const hasText = Boolean(explanationText(id));
  slot.explainOpen = hasText || !slot.explainOpen;
  renderDocuments();
  if (slot.explainOpen) els.explain.focus();
  // With an explanation already typed the press changed nothing. With an empty box only the row's message changes.
  if (!hasText) announceExplainView(id);
}

function explanationChanged(id) {
  const slot = documentState[id];
  if (!slot || documentsDisabled || !slotExplainable(id)) return;
  // The student is typing in the box, so it stays open even if they delete everything.
  slot.explainOpen = true;
  // Explaining a missing document replaces an "inside a file I already added" choice that was set aside while the FAFSA row was hidden.
  if (explanationText(id)) slot.insideHeld = false;
  renderDocuments();
  announceAttachments(id, true);
}

function buildDocumentChip(id, entry) {
  const item = makeElement('li', { className: 'doc-chip' });
  const remove = makeElement('button', { type: 'button', className: 'text-button doc-chip-remove', 'aria-label': `Remove ${entry.name}` }, 'Remove');
  remove.addEventListener('click', () => removeSupportingFile(id, entry));
  item.append(makeElement('span', { className: 'doc-chip-name' }, entry.name), makeElement('span', { className: 'doc-chip-meta' }), remove);
  return item;
}

function updateDocumentChip(id, entry) {
  // A PDF's page count shows once it has been read, so a document longer than its row asks for is easy to spot.
  const parts = entry.bytes && entry.pagesKnown && entry.type === 'application/pdf' ? [pageCountText(entry.pages)] : [];
  parts.push(formatFileSize(entry.size));
  if (!entry.bytes) parts.push('checking…');
  else if (supportingPacketSize(entry) > entry.size * 1.1) parts.push(`counts as ${formatFileSize(supportingPacketSize(entry))} in the packet`);
  const duplicate = duplicateSlotOf(id, entry);
  if (duplicate) parts.push(`same file as ${slotShortLabel(duplicate)}, included once`);
  const meta = entry.chip.querySelector('.doc-chip-meta');
  const text = ` · ${parts.join(' · ')}`;
  if (meta.textContent !== text) meta.textContent = text;
  entry.chip.querySelector('.doc-chip-remove').disabled = documentsDisabled;
}

function renderDocumentSlot(id) {
  const els = documentEls[id];
  const slot = documentState[id];
  if (!els) return;
  const applies = slotApplies(id);
  const satisfied = applies && slotSatisfied(id);
  const offerInside = applies && !slot.files.length && otherSlotsHaveFiles(id);
  const offerExplain = explainOffered(id);
  const explained = offerExplain && slotExplained(id);
  const explainShown = offerExplain && (slot.explainOpen || explained);
  // A limit problem is more specific than a general "upload this document" message, so it is the one shown.
  const shownError = (applies && limitMessageFor(id)) || slot.error;
  // The message for an open, empty explanation box belongs to that box. Every other message belongs to the file picker.
  const errorOnExplain = Boolean(shownError) && explainShown && !explained && slot.errorKind === 'validation';
  els.row.hidden = !applies;
  els.row.classList.toggle('is-done', satisfied);
  els.row.classList.toggle('is-explained', satisfied && explained);
  els.row.classList.toggle('has-error', Boolean(shownError));
  els.state.hidden = !satisfied;
  const stateText = satisfied && explained ? ' Explained' : ' Added';
  if (els.stateText.textContent !== stateText) els.stateText.textContent = stateText;
  const chips = slot.files.map(entry => entry.chip || (entry.chip = buildDocumentChip(id, entry)));
  for (const child of Array.from(els.chips.children)) if (!chips.includes(child)) child.remove();
  chips.forEach((chip, index) => { if (els.chips.children[index] !== chip) els.chips.insertBefore(chip, els.chips.children[index] || null); });
  slot.files.forEach(entry => updateDocumentChip(id, entry));
  els.chips.hidden = !chips.length;
  els.insideWrap.hidden = !offerInside;
  els.inside.checked = offerInside && slot.inside;
  els.inside.disabled = documentsDisabled;
  els.input.disabled = documentsDisabled;
  els.explainToggle.hidden = !offerExplain;
  els.explainToggle.disabled = documentsDisabled;
  els.explainToggle.setAttribute('aria-expanded', String(explainShown));
  els.explainPanel.hidden = !explainShown;
  els.explain.disabled = documentsDisabled;
  if (explainShown) fitExplainHeight(els.explain);
  if (els.error.textContent !== shownError) els.error.textContent = shownError;
  els.error.hidden = !shownError;
  setDescribedBy(els.input, els.state.id, satisfied);
  setDescribedBy(els.input, els.error.id, Boolean(shownError) && !errorOnExplain);
  if (shownError && !errorOnExplain) els.input.setAttribute('aria-invalid', 'true');
  else els.input.removeAttribute('aria-invalid');
  setDescribedBy(els.explain, els.error.id, errorOnExplain);
  if (errorOnExplain) els.explain.setAttribute('aria-invalid', 'true');
  else els.explain.removeAttribute('aria-invalid');
}

function renderDocuments() {
  if (!documentsRoot) return;
  for (const id of DOCUMENT_SLOT_IDS) renderDocumentSlot(id);
  // The note about explaining a missing document shows only while a row is offering that choice, so it never points at a button that is not there.
  const explainNote = documentsRoot.querySelector('.doc-explain-note');
  if (explainNote) explainNote.hidden = !EXPLAINABLE_SLOT_IDS.some(explainOffered);
  documentsRoot.classList.toggle('is-disabled', documentsDisabled);
  const status = document.getElementById('attachmentStatus');
  if (!status) return;
  const included = includedSupportingEntries();
  const total = included.reduce((sum, entry) => sum + supportingPacketSize(entry), 0);
  const summary = included.length ? `${included.length} ${included.length === 1 ? 'file' : 'files'} added (${formatFileSize(total)} of 15 MB).` : 'No documents added yet.';
  const text = documentStatusNote?.text ? `${documentStatusNote.text} ${summary}` : summary;
  status.classList.toggle('error', Boolean(documentStatusNote?.error));
  if (status.textContent !== text) status.textContent = text;
}

function buildDocumentSlots(root) {
  // If the rows are ever built again, what the student typed in the explanation boxes is carried over to the new boxes.
  const typed = Object.fromEntries(DOCUMENT_SLOT_IDS.map(id => [id, documentEls[id]?.explain?.value || '']));
  documentEls = {};
  for (const id of DOCUMENT_SLOT_IDS) for (const entry of documentState[id].files) entry.chip = null;
  const fragment = document.createDocumentFragment();
  for (const slot of DOCUMENT_SLOTS) {
    const id = slot.id;
    const row = makeElement('div', { className: 'doc-slot', id: `docSlot-${id}`, 'data-slot': id, role: 'group', 'aria-labelledby': `docSlotLabel-${id}` });
    const main = makeElement('div', { className: 'doc-slot-main' });
    const text = makeElement('div', { className: 'doc-slot-text' });
    text.append(makeElement('span', { className: 'doc-slot-label', id: `docSlotLabel-${id}` }, slot.label));
    if (slot.sub) text.append(makeElement('span', { className: 'doc-slot-sub', id: `docSlotSub-${id}` }, slot.sub));
    const action = makeElement('div', { className: 'doc-slot-action' });
    const state = makeElement('span', { className: 'doc-slot-state', id: `docSlotState-${id}`, hidden: true });
    const stateText = makeElement('span', {}, ' Added');
    state.append(makeElement('span', { 'aria-hidden': 'true' }, '✓'), stateText);
    const input = makeElement('input', { type: 'file', id: `docFile-${id}`, className: 'doc-slot-input', accept: SUPPORTING_ACCEPT, multiple: true, 'aria-label': `Choose file for ${slot.label}`, 'aria-describedby': slot.sub ? `docSlotSub-${id}` : null });
    const choose = makeElement('label', { className: 'doc-slot-choose', for: `docFile-${id}` }, 'Choose file');
    action.append(state, input, choose);
    main.append(text, action);
    const chips = makeElement('ul', { className: 'doc-chips', 'aria-label': `Files added for ${slot.label}`, hidden: true });
    const insideWrap = makeElement('label', { className: 'check doc-inside', hidden: true });
    const inside = makeElement('input', { type: 'checkbox', id: `docInside-${id}` });
    insideWrap.append(inside, makeElement('span', {}, 'Already included inside a combined PDF I uploaded above'));
    // A student who cannot provide the document opens this box and says why. The cover letter's rule is that a missing document
    // must be explained; the explanation prints in the application's Additional Information section.
    const explainToggle = makeElement('button', {
      type: 'button', className: 'text-button doc-explain-toggle', id: `docExplainToggle-${id}`, hidden: true,
      'aria-expanded': 'false', 'aria-controls': `docExplainPanel-${id}`, 'aria-label': `I can't provide this document: ${slot.label}`,
    }, "I can't provide this document");
    const explainPanel = makeElement('div', { className: 'doc-explain-panel', id: `docExplainPanel-${id}`, hidden: true });
    const explain = makeElement('textarea', {
      id: `docExplain-${id}`, name: explainFieldName(id), form: 'application', className: 'doc-explain-input', rows: 3,
      maxlength: EXPLAIN_MAX_LENGTH, autocomplete: 'off', 'aria-labelledby': `docExplainLabel-${id} docSlotLabel-${id}`,
      'aria-describedby': `docExplainHint-${id}`,
    });
    explain.value = typed[id];
    explainPanel.append(
      makeElement('label', { for: `docExplain-${id}`, id: `docExplainLabel-${id}` }, 'Explain why this document is missing'),
      explain,
      makeElement('p', { className: 'doc-explain-hint', id: `docExplainHint-${id}` }, `Your explanation is printed in the Additional Information section of your application. If you add the document later, the explanation is left out. You can type up to ${EXPLAIN_MAX_LENGTH} characters.`),
    );
    const error = document.getElementById(`err-doc_${id}`) || makeElement('p', { className: 'field-error', id: `err-doc_${id}` });
    error.hidden = true;
    // Only a row that can be explained gets the button and the box. In every other row they stay out of the page, so no explanation can
    // be typed, saved or restored for it.
    if (slotExplainable(id)) row.append(main, chips, insideWrap, explainToggle, explainPanel, error);
    else row.append(main, chips, insideWrap, error);
    input.addEventListener('change', () => {
      addSupportingFiles(id, input.files);
      input.value = '';
    });
    inside.addEventListener('change', () => setInsideChoice(id, inside.checked));
    explainToggle.addEventListener('click', () => toggleExplain(id));
    explain.addEventListener('input', () => explanationChanged(id));
    documentEls[id] = { row, input, state, stateText, chips, insideWrap, inside, explainToggle, explainPanel, explain, error };
    fragment.append(row);
  }
  fragment.append(makeElement('p', { className: 'doc-explain-note', id: 'documentExplainNote', hidden: true }, "Can't get your FAFSA Submission Summary before the deadline? Choose “I can't provide this document” in its row and explain why."));
  root.replaceChildren(fragment);
}

function ensureDocumentsRendered() {
  if (documentsRoot?.isConnected) return true;
  const root = document.getElementById('documentSlots');
  if (!root) return false;
  documentsRoot = root;
  buildDocumentSlots(root);
  renderDocuments();
  return true;
}

window.FCGCAttachments = {
  slotIds: DOCUMENT_SLOT_IDS,
  slotLabel: id => slotShortLabel(id),
  // Deduplicated {name, type, size, bytes, slot} objects in row order, from the rows that apply.
  async getPreparedFiles() {
    for (let round = 0; round < 20; round++) {
      const pending = [];
      for (const id of DOCUMENT_SLOT_IDS) {
        if (!slotApplies(id)) continue;
        for (const entry of documentState[id].files) if (!entry.bytes && entry.ready) pending.push(entry.ready);
      }
      if (!pending.length) break;
      await Promise.allSettled(pending);
    }
    return preparedSupportingFiles();
  },
  missingSlots(options = {}) {
    const fafsaFiled = typeof options?.fafsaFiled === 'boolean' ? options.fafsaFiled : fafsaRequired;
    return DOCUMENT_SLOT_IDS.filter(id => (id !== 'fafsa' || fafsaFiled) && !slotSatisfied(id));
  },
  // Whether the "inside a file I already added" box is on offer in a row, so a message mentions it only when it is there.
  insideOffered(id) {
    return Boolean(documentState[id]) && slotApplies(id) && !documentState[id].files.length && otherSlotsHaveFiles(id);
  },
  // True while a row's explanation box is open with nothing typed in it.
  explainPending(id) {
    return Boolean(documentState[id]) && explainPending(id);
  },
  // The explanations that stand in for a missing document right now, in row order: {slot, label, text, field}. A row with a file, a
  // row marked as inside another file, and the FAFSA row when the FAFSA answer is not Yes are left out, even if their box holds text.
  missingExplanations(options = {}) {
    const fafsaFiled = typeof options?.fafsaFiled === 'boolean' ? options.fafsaFiled : fafsaRequired;
    return DOCUMENT_SLOT_IDS
      .filter(id => (id !== 'fafsa' || fafsaFiled) && slotExplained(id))
      .map(id => ({ slot: id, label: slotShortLabel(id), text: explanationText(id), field: explainFieldName(id) }));
  },
  // Field names of the explanation boxes whose row now has a file or is marked as inside another file. The document replaced the
  // explanation, so the form leaves that text out of the saved answers and it cannot come back when saved progress is restored.
  // True while the row shows the "I can't provide this document" button: it has no file and is not marked as inside another file.
  explainOffered(id) {
    return Boolean(documentState[id]) && !documentsDisabled && explainOffered(id);
  },
  supersededExplanations() {
    return DOCUMENT_SLOT_IDS.filter(id => documentState[id].files.length > 0 || insideCounts(id)).map(explainFieldName);
  },
  focusSlot(id) {
    ensureDocumentsRendered();
    const els = documentEls[id];
    if (!els || els.row.hidden) return null;
    els.row.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    // An open, empty explanation box is what the student was in the middle of, so that is where they are taken.
    const target = explainPending(id) && !els.explainPanel.hidden ? els.explain : els.input;
    target.focus({ preventScroll: true });
    return target;
  },
  setSlotError(id, message) {
    if (!documentState[id]) return;
    const text = String(message || '');
    if (documentState[id].error === text) return;
    setSlotProblem(id, text, 'validation');
    if (ensureDocumentsRendered()) renderDocuments();
  },
  setFafsaRequired(required) {
    const next = Boolean(required);
    ensureDocumentsRendered();
    if (next === fafsaRequired) return;
    fafsaRequired = next;
    if (!next) {
      setSlotProblem('fafsa', '', '');
      if (documentStatusNote?.kind === 'limit') documentStatusNote = null;
      // A hidden FAFSA row's files leave the packet, so an "inside a file I already added" choice that relied on them no longer holds.
      // The choice is remembered and comes back if the FAFSA row returns with its files.
      const cleared = normalizeInsideChoices();
      for (const id of cleared) documentState[id].insideHeld = true;
      if (cleared.length) documentStatusNote = { text: insideClearedNote(cleared, ', because your FAFSA file only counts when the FAFSA answer is Yes'), error: false, kind: 'fafsa-hidden' };
    } else {
      const restored = DOCUMENT_SLOT_IDS.filter(id => documentState[id].insideHeld && !documentState[id].files.length && otherSlotsHaveFiles(id));
      for (const id of DOCUMENT_SLOT_IDS) documentState[id].insideHeld = false;
      for (const id of restored) {
        documentState[id].inside = true;
        setSlotProblem(id, '', '');
      }
      const problem = supportingLimitProblem();
      if (problem) documentStatusNote = { text: `${problem} Remove a file to continue.`, error: true, kind: 'limit' };
      else if (restored.length) documentStatusNote = { text: `${slotListText(restored)} ${restored.length === 1 ? 'is' : 'are'} again marked as inside a file you already added.`, error: false };
      // The FAFSA answer is Yes again, so a note that says a choice was cleared because the answer was not Yes no longer applies.
      else if (documentStatusNote?.kind === 'fafsa-hidden') documentStatusNote = null;
    }
    renderDocuments();
    Promise.resolve().then(() => announceAttachments('fafsa'));
  },
  disableAll() {
    documentsDisabled = true;
    if (ensureDocumentsRendered()) renderDocuments();
  },
  // Clears the files and row choices. Explanation text is an answer: restoring saved progress sets it, and it is left as it is here,
  // so a restored explanation shows again in its row.
  clearAll() {
    const hadAny = DOCUMENT_SLOT_IDS.some(id => documentState[id].files.length || documentState[id].inside || documentState[id].explainOpen);
    for (const id of DOCUMENT_SLOT_IDS) Object.assign(documentState[id], { files: [], inside: false, insideHeld: false, explainOpen: false, error: '', errorKind: '' });
    documentStatusNote = null;
    if (ensureDocumentsRendered()) renderDocuments();
    if (hadAny) announceAttachments(null);
  },
};

// Dedicated Applicant Digital Photo uploader with automatic browser resize/compression to crisp JPEG.
// Portrait or square photos pass straight through; a wider photo is first cropped to a 4:5 portrait.
const PHOTO_MIN_SIDE = 240;
const PHOTO_MAX_SIDE = 1600;
const PHOTO_SQUARE_TOLERANCE = 1.02;
const PHOTO_FRAME_RATIO = 4 / 5;
const PHOTO_TOO_SMALL_MESSAGE = 'This photo is too small to print clearly. Choose a larger photo.';
const PHOTO_OPEN_MESSAGE = 'Could not open that photo. Please choose a standard JPG or PNG image.';
const PHOTO_READY_NOTE = 'It will be included directly inside your submitted application.';
let photoEls = {};
let photoStepWired = false;
let preparedPhoto = null;
let photoPreviewUrl = null;
let photoLoadToken = 0;

function clearPhotoPreviewUrl() {
  if (photoPreviewUrl) {
    URL.revokeObjectURL(photoPreviewUrl);
    photoPreviewUrl = null;
  }
}

function announcePhoto() {
  window.dispatchEvent(new CustomEvent('fcgc-photo-changed'));
}

function setPhotoStatus(text, className) {
  if (!photoEls.status) return;
  photoEls.status.className = className;
  photoEls.status.textContent = text;
}

function checkPhotoFile(file) {
  const lowerName = (file.name || '').toLowerCase();
  if (lowerName.endsWith('.heic') || lowerName.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif') {
    throw new Error('Apple HEIC photos cannot be uploaded from a computer. Quick fix: upload directly from your iPhone (it converts automatically to JPG), or open the photo, take a screenshot, and upload that JPG or PNG image.');
  }
  if (!['image/jpeg', 'image/png'].includes(file.type) && !/\.(jpe?g|png)$/i.test(lowerName)) {
    throw new Error('Applicant photos must be a standard JPG or PNG image.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Choose a photo smaller than 20 MB.');
  }
}

// Decode with the camera's orientation applied, so a phone portrait is measured and drawn as a portrait.
async function decodePhoto(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (bitmap.width && bitmap.height) return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close?.() };
      bitmap.close?.();
    } catch {
      // Older browsers: an image element's natural size already follows the photo's orientation.
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(PHOTO_OPEN_MESSAGE));
      el.src = objectUrl;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(objectUrl) };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function encodePhotoJpeg(decoded, rect, width, height, originalName) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the photo. Try a JPG or PNG image.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(decoded.source, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not prepare the photo. Try a JPG or PNG image.'))),
      'image/jpeg',
      0.88,
    );
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length > 4.5 * 1024 * 1024) {
    throw new Error('The photo is still too large after compression. Please choose a smaller JPG or PNG photo.');
  }
  const baseName = (originalName || 'applicant-photo').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48) || 'applicant-photo';
  return {
    bytes,
    file: new File([bytes], `${baseName}.jpg`, { type: 'image/jpeg' }),
    width,
    height,
    originalName,
  };
}

function photoChoice(choice) {
  return Object.assign(new Error(choice), { photoChoice: choice });
}

async function normalizePhotoToJpeg(file, token = photoLoadToken) {
  checkPhotoFile(file);
  const decoded = await decodePhoto(file);
  try {
    const { width, height } = decoded;
    if (!width || !height) throw new Error(PHOTO_OPEN_MESSAGE);
    if (Math.min(width, height) < PHOTO_MIN_SIDE) throw new Error(PHOTO_TOO_SMALL_MESSAGE);
    let rect = { x: 0, y: 0, width, height };
    let cropped = false;
    if (width > height * PHOTO_SQUARE_TOLERANCE) {
      // The largest 4:5 portrait inside a wide photo must still be big enough to print.
      if (height * PHOTO_FRAME_RATIO < PHOTO_MIN_SIDE) throw new Error(PHOTO_TOO_SMALL_MESSAGE);
      if (token !== photoLoadToken) throw photoChoice('stale');
      setPhotoStatus('Your photo is wider than a portrait. Crop it in the window that opened to continue.', 'hint');
      const choice = await openPhotoCrop(decoded);
      if (token !== photoLoadToken) throw photoChoice('stale');
      if (!choice || choice === 'different') throw photoChoice(choice || 'cancelled');
      rect = choice;
      cropped = true;
      setPhotoStatus('Preparing photo…', 'hint');
    }
    let outWidth;
    let outHeight;
    if (cropped) {
      // Whole multiples of 5 keep the output exactly 4:5; the small allowance absorbs floating-point rounding.
      outHeight = Math.max(5, Math.floor((Math.min(PHOTO_MAX_SIDE, rect.height) + 0.01) / 5) * 5);
      outWidth = (outHeight / 5) * 4;
    } else {
      const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(width, height));
      outWidth = Math.max(1, Math.round(width * scale));
      outHeight = Math.max(1, Math.round(height * scale));
    }
    const result = await encodePhotoJpeg(decoded, rect, outWidth, outHeight, file.name);
    result.cropped = cropped;
    return result;
  } finally {
    decoded.release();
  }
}

function clearPreparedPhoto() {
  preparedPhoto = null;
  clearPhotoPreviewUrl();
  if (photoEls.previewWrap) photoEls.previewWrap.hidden = true;
  if (photoEls.previewImg) photoEls.previewImg.removeAttribute('src');
  photoEls.input?.classList.remove('has-photo');
}

function resetApplicantPhoto(silent = false) {
  ++photoLoadToken;
  closePhotoCrop();
  clearPreparedPhoto();
  if (photoEls.input) photoEls.input.value = '';
  if (!silent) setPhotoStatus('No applicant photo selected yet.', 'hint');
}

function setPhotoError(message) {
  const text = String(message || '');
  const input = photoEls.input || document.getElementById('applicantPhoto');
  let error = document.getElementById('err-photo');
  if (!error && text && input) {
    error = makeElement('p', { className: 'field-error', id: 'err-photo' });
    input.insertAdjacentElement('afterend', error);
  }
  if (error) {
    error.textContent = text;
    error.hidden = !text;
  }
  if (!input) return;
  setDescribedBy(input, 'err-photo', Boolean(text));
  if (text) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

async function handleApplicantPhotoChange() {
  const file = photoEls.input?.files?.[0];
  if (!file) {
    resetApplicantPhoto();
    announcePhoto();
    return;
  }
  const token = ++photoLoadToken;
  const hadPhoto = Boolean(preparedPhoto);
  clearPreparedPhoto();
  if (hadPhoto) announcePhoto();
  setPhotoStatus('Preparing photo…', 'hint');
  try {
    const result = await normalizePhotoToJpeg(file, token);
    if (token !== photoLoadToken) return;
    preparedPhoto = result;
    clearPhotoPreviewUrl();
    photoPreviewUrl = URL.createObjectURL(result.file);
    if (photoEls.previewImg) photoEls.previewImg.src = photoPreviewUrl;
    if (photoEls.fileName) photoEls.fileName.textContent = result.originalName;
    if (photoEls.fileDetail) photoEls.fileDetail.textContent = `Ready · ${result.width}×${result.height} px · ${Math.max(1, Math.round(result.bytes.length / 1024))} KB JPEG (${result.cropped ? 'cropped to portrait; ' : ''}included in PDF & email)`;
    if (photoEls.previewWrap) photoEls.previewWrap.hidden = false;
    // The prepared photo is kept separately, so the picker is emptied: choosing the same file again (to redo a crop) then works.
    // While a photo is ready, the picker's own "No file chosen" text is hidden (uploads.css) because the preview below shows the photo.
    if (photoEls.input) {
      photoEls.input.value = '';
      photoEls.input.classList.add('has-photo');
    }
    setPhotoStatus(result.cropped ? `Photo cropped and ready. ${PHOTO_READY_NOTE}` : `Applicant photo ready. ${PHOTO_READY_NOTE}`, 'small');
    setPhotoError('');
  } catch (error) {
    if (token !== photoLoadToken) return;
    resetApplicantPhoto(true);
    if (error?.photoChoice === 'different') {
      setPhotoStatus('Choose a different photo. Portrait (taller than wide) or square photos work best.', 'hint photo-note');
    } else if (error?.photoChoice === 'cancelled') {
      setPhotoStatus('No photo added. To use that photo, choose it again and press “Use this crop”, or choose a portrait or square photo instead.', 'hint photo-note');
    } else {
      setPhotoStatus(error instanceof Error ? error.message : 'Could not load that photo.', 'hint error');
    }
  }
  announcePhoto();
}

// A crop button closes the window on the first press of a double-click or double-tap. For a moment afterwards, presses near that
// spot are ignored, so the second press cannot reach a page control under the button. After a key press, only a key-made click on
// the photo picker is ignored, so a repeated key cannot open the file chooser again; keys work on every other control at once.
const PRESS_SHIELD_MS = 600;
const PRESS_SHIELD_RADIUS = 40;
const PRESS_SHIELD_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchend', 'click', 'dblclick'];
let pressShield = null;

// The photo picker: its file input (the browser's own choose-file button is part of it) or a label that opens it.
function opensPhotoPicker(target) {
  const input = photoEls.input || document.getElementById('applicantPhoto');
  return Boolean(input && target instanceof Element && (target === input || target.closest('label')?.control === input));
}

function pressShieldHandler(event) {
  const shield = pressShield;
  if (!shield || !event.isTrusted) return;
  if (performance.now() - shield.at > PRESS_SHIELD_MS) {
    endPressShield();
    return;
  }
  let hit;
  if (shield.keyboard) {
    hit = event.type === 'click' && event.detail === 0 && opensPhotoPicker(event.target);
  } else {
    const point = event.changedTouches?.[0] || event;
    hit = Number.isFinite(point.clientX) && Math.hypot(point.clientX - shield.x, point.clientY - shield.y) <= PRESS_SHIELD_RADIUS;
  }
  if (!hit) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

function endPressShield() {
  if (!pressShield) return;
  clearTimeout(pressShield.timer);
  pressShield = null;
  for (const type of PRESS_SHIELD_EVENTS) window.removeEventListener(type, pressShieldHandler, true);
}

function startPressShield(event) {
  endPressShield();
  const keyboard = !event || event.detail === 0;
  pressShield = { at: performance.now(), keyboard, x: event?.clientX || 0, y: event?.clientY || 0, timer: setTimeout(endPressShield, PRESS_SHIELD_MS) };
  for (const type of PRESS_SHIELD_EVENTS) window.addEventListener(type, pressShieldHandler, { capture: true, passive: false });
}

// Crop dialog for wide photos: a fixed 4:5 portrait frame over the photo. Drag, pinch, arrow keys or the slider adjust it.
const photoCrop = { ui: null, state: null, pointers: new Map(), pinch: null };

function drawPhotoCropPreview(canvas, decoded) {
  const scale = Math.min(1, 4096 / Math.max(decoded.width, decoded.height), Math.sqrt(12000000 / (decoded.width * decoded.height)));
  canvas.width = Math.max(1, Math.round(decoded.width * scale));
  canvas.height = Math.max(1, Math.round(decoded.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
}

function renderPhotoCrop() {
  const state = photoCrop.state;
  const ui = photoCrop.ui;
  if (!state || !ui) return;
  state.zoom = Math.min(state.maxZoom, Math.max(1, Number(state.zoom) || 1));
  const scale = state.base * state.zoom;
  const halfWidth = state.frame.w / scale / 2;
  const halfHeight = state.frame.h / scale / 2;
  state.cx = Math.max(halfWidth, Math.min(state.iw - halfWidth, state.cx));
  state.cy = Math.max(halfHeight, Math.min(state.ih - halfHeight, state.cy));
  const left = state.frame.x + state.frame.w / 2 - state.cx * scale;
  const top = state.frame.y + state.frame.h / 2 - state.cy * scale;
  ui.canvas.style.width = `${state.iw * scale}px`;
  ui.canvas.style.height = `${state.ih * scale}px`;
  ui.canvas.style.transform = `translate(${left}px, ${top}px)`;
  if (Math.abs(Number(ui.zoom.value) - state.zoom) > 0.0001) ui.zoom.value = String(state.zoom);
  const zoomText = `${Math.round(state.zoom * 100)} percent`;
  if (ui.zoom.getAttribute('aria-valuetext') !== zoomText) ui.zoom.setAttribute('aria-valuetext', zoomText);
}

function layoutPhotoCrop() {
  const state = photoCrop.state;
  const ui = photoCrop.ui;
  if (!state || !ui) return;
  const width = ui.stage.clientWidth;
  const height = ui.stage.clientHeight;
  if (!width || !height) return;
  const pad = width < 360 ? 12 : 18;
  const frameHeight = Math.max(20, Math.min(height - pad * 2, (width - pad * 2) / PHOTO_FRAME_RATIO));
  const frameWidth = frameHeight * PHOTO_FRAME_RATIO;
  state.frame = { x: (width - frameWidth) / 2, y: (height - frameHeight) / 2, w: frameWidth, h: frameHeight };
  state.base = Math.max(frameWidth / state.iw, frameHeight / state.ih);
  ui.frame.style.left = `${state.frame.x}px`;
  ui.frame.style.top = `${state.frame.y}px`;
  ui.frame.style.width = `${frameWidth}px`;
  ui.frame.style.height = `${frameHeight}px`;
  renderPhotoCrop();
}

function movePhotoCrop(dx, dy) {
  const state = photoCrop.state;
  if (!state) return;
  const scale = state.base * state.zoom;
  state.cx -= dx / scale;
  state.cy -= dy / scale;
  renderPhotoCrop();
}

function setPhotoCropZoom(value) {
  if (!photoCrop.state) return;
  photoCrop.state.zoom = value;
  renderPhotoCrop();
}

// The frame's area in the original photo's pixels.
function currentPhotoCropRect() {
  const state = photoCrop.state;
  renderPhotoCrop();
  const scale = state.base * state.zoom;
  const width = Math.min(state.iw, state.frame.w / scale);
  const height = Math.min(state.ih, state.frame.h / scale);
  return {
    x: Math.max(0, Math.min(state.iw - width, state.cx - width / 2)),
    y: Math.max(0, Math.min(state.ih - height, state.cy - height / 2)),
    width,
    height,
  };
}

function photoCropPointerDistance() {
  const [a, b] = Array.from(photoCrop.pointers.values());
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}

function buildPhotoCrop() {
  const dialog = makeElement('dialog', { id: 'photoCropDialog', className: 'crop-dialog', 'aria-labelledby': 'photoCropTitle', 'aria-describedby': 'photoCropHelp' });
  const body = makeElement('div', { className: 'crop-dialog-body' });
  const stage = makeElement('div', { id: 'photoCropStage', className: 'crop-stage', tabindex: '0', role: 'application', 'aria-label': 'Photo crop area', 'aria-describedby': 'photoCropKeys' });
  const canvas = makeElement('canvas', { className: 'crop-image', width: '1', height: '1', 'aria-hidden': 'true' });
  const frame = makeElement('div', { className: 'crop-frame', 'aria-hidden': 'true' });
  stage.append(canvas, frame);
  const zoomRow = makeElement('div', { className: 'crop-zoom' });
  const zoom = makeElement('input', { type: 'range', id: 'photoCropZoom', min: '1', max: '4', step: '0.05', value: '1', 'aria-valuetext': '100 percent' });
  zoomRow.append(makeElement('label', { for: 'photoCropZoom' }, 'Zoom'), zoom);
  const actions = makeElement('div', { className: 'tools crop-actions' });
  const use = makeElement('button', { type: 'button', id: 'photoCropUse', className: 'primary' }, 'Use this crop');
  const other = makeElement('button', { type: 'button', id: 'photoCropOther', className: 'secondary' }, 'Choose a different photo');
  actions.append(use, other);
  const help = makeElement('p', { id: 'photoCropHelp', className: 'hint' });
  body.append(
    makeElement('h2', { id: 'photoCropTitle' }, 'Crop your photo'),
    help,
    stage,
    makeElement('p', { id: 'photoCropKeys', className: 'sr-only' }, 'Arrow keys move the photo 10 pixels; hold Shift to move it 50 pixels. Plus and minus zoom in and out.'),
    zoomRow,
    actions,
  );
  dialog.append(body);
  document.body.append(dialog);

  dialog.addEventListener('cancel', () => { if (photoCrop.state) photoCrop.state.result = null; });
  dialog.addEventListener('close', () => {
    const state = photoCrop.state;
    photoCrop.state = null;
    photoCrop.pointers.clear();
    photoCrop.pinch = null;
    stage.classList.remove('is-dragging');
    canvas.width = 1;
    canvas.height = 1;
    state?.resolve(state.result);
  });
  // The first press closes the window; startPressShield keeps the second press of a double-click or double-tap off the page below.
  use.addEventListener('click', event => {
    const state = photoCrop.state;
    if (!state || state.finishing) return;
    state.finishing = true;
    state.result = currentPhotoCropRect();
    startPressShield(event);
    dialog.close();
  });
  other.addEventListener('click', event => {
    const state = photoCrop.state;
    if (!state || state.finishing) return;
    state.finishing = true;
    state.result = 'different';
    startPressShield(event);
    dialog.close();
    if (photoEls.input && !photoEls.input.disabled) photoEls.input.click();
  });
  zoom.addEventListener('input', () => setPhotoCropZoom(Number(zoom.value)));
  stage.addEventListener('keydown', event => {
    const state = photoCrop.state;
    if (!state) return;
    const step = event.shiftKey ? 50 : 10;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) movePhotoCrop(...moves[event.key]);
    else if (event.key === '+' || event.key === '=') setPhotoCropZoom(state.zoom + 0.1);
    else if (event.key === '-' || event.key === '_') setPhotoCropZoom(state.zoom - 0.1);
    else return;
    event.preventDefault();
  });
  stage.addEventListener('pointerdown', event => {
    if (!photoCrop.state || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    stage.focus({ preventScroll: true });
    try { stage.setPointerCapture(event.pointerId); } catch { /* Capture is optional. */ }
    photoCrop.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    stage.classList.add('is-dragging');
    if (photoCrop.pointers.size === 2) photoCrop.pinch = { distance: photoCropPointerDistance(), zoom: photoCrop.state.zoom };
  });
  stage.addEventListener('pointermove', event => {
    const point = photoCrop.pointers.get(event.pointerId);
    if (!point || !photoCrop.state) return;
    event.preventDefault();
    const dx = event.clientX - point.x;
    const dy = event.clientY - point.y;
    point.x = event.clientX;
    point.y = event.clientY;
    if (photoCrop.pointers.size >= 2 && photoCrop.pinch) {
      const distance = photoCropPointerDistance();
      if (photoCrop.pinch.distance > 0 && distance > 0) setPhotoCropZoom(photoCrop.pinch.zoom * distance / photoCrop.pinch.distance);
      movePhotoCrop(dx / 2, dy / 2);
    } else {
      movePhotoCrop(dx, dy);
    }
  });
  const endPointer = event => {
    if (!photoCrop.pointers.delete(event.pointerId)) return;
    if (photoCrop.pointers.size < 2) photoCrop.pinch = null;
    if (!photoCrop.pointers.size) stage.classList.remove('is-dragging');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, endPointer);
  stage.addEventListener('wheel', event => {
    if (!photoCrop.state) return;
    event.preventDefault();
    setPhotoCropZoom(photoCrop.state.zoom * Math.exp(-event.deltaY * 0.0015));
  }, { passive: false });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => layoutPhotoCrop()).observe(stage);
  else window.addEventListener('resize', () => layoutPhotoCrop());
  return { dialog, stage, canvas, frame, zoom, help };
}

// Resolves with the crop rectangle, 'different', or null when cancelled (Escape).
function openPhotoCrop(decoded) {
  if (!photoCrop.ui) photoCrop.ui = buildPhotoCrop();
  const ui = photoCrop.ui;
  return new Promise(resolve => {
    const largestWidth = Math.min(decoded.width, decoded.height * PHOTO_FRAME_RATIO);
    photoCrop.state = {
      iw: decoded.width,
      ih: decoded.height,
      cx: decoded.width / 2,
      cy: decoded.height / 2,
      zoom: 1,
      maxZoom: Math.max(1, Math.min(4, largestWidth / PHOTO_MIN_SIDE)),
      frame: { x: 0, y: 0, w: 1, h: 1 },
      base: 1,
      result: null,
      resolve,
    };
    drawPhotoCropPreview(ui.canvas, decoded);
    ui.help.textContent = window.matchMedia?.('(pointer: coarse)').matches
      ? 'Your photo is wider than a portrait. Drag the photo to place your head and shoulders inside the frame. Pinch or use the slider to zoom.'
      : 'Your photo is wider than a portrait. Drag the photo, or use the arrow keys, to place your head and shoulders inside the frame. Use the slider to zoom.';
    ui.zoom.max = String(photoCrop.state.maxZoom);
    ui.zoom.value = '1';
    ui.zoom.disabled = photoCrop.state.maxZoom <= 1.001;
    try {
      ui.dialog.showModal();
    } catch {
      photoCrop.state = null;
      resolve(null);
      return;
    }
    layoutPhotoCrop();
    ui.stage.focus({ preventScroll: true });
  });
}

function closePhotoCrop() {
  if (photoCrop.state) photoCrop.state.result = null;
  if (photoCrop.ui?.dialog.open) photoCrop.ui.dialog.close();
}

function initApplicantPhoto() {
  if (photoStepWired) return;
  photoStepWired = true;
  photoEls = {
    input: document.getElementById('applicantPhoto'),
    previewWrap: document.getElementById('photoPreviewWrap'),
    previewImg: document.getElementById('photoPreviewImg'),
    fileName: document.getElementById('photoFileName'),
    fileDetail: document.getElementById('photoFileDetail'),
    status: document.getElementById('photoStatus'),
    clearButton: document.getElementById('clearPhoto'),
  };
  photoEls.input?.addEventListener('change', handleApplicantPhotoChange);
  photoEls.clearButton?.addEventListener('click', () => {
    resetApplicantPhoto();
    announcePhoto();
  });
}

window.FCGCPhoto = {
  getPreparedPhoto: () => preparedPhoto,
  clearPhoto: () => resetApplicantPhoto(),
  focus() {
    const input = photoEls.input || document.getElementById('applicantPhoto');
    if (!input) return null;
    input.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    input.focus({ preventScroll: true });
    return input;
  },
  setError: message => setPhotoError(message),
};

// Render the document rows once their container exists, and wire the photo step.
function initAttachments() {
  initApplicantPhoto();
  if (ensureDocumentsRendered() || typeof MutationObserver !== 'function') return;
  const observer = new MutationObserver(() => {
    if (ensureDocumentsRendered()) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAttachments, { once: true });
else initAttachments();
