/**
 * Whether the ChatGPT Sites identity headers (oai-authenticated-user-*) may be believed on this host.
 *
 * The ChatGPT Sites proxy adds those headers after its own sign-in and removes any copy a visitor sends.
 * Nothing does that on other hosts, such as the Cloudflare Worker address the public site runs on, so there
 * a visitor could send the headers and name any editor. They are honored only on a ChatGPT Sites host, and
 * on the local dev server, whose plugin plays the proxy's part.
 */
const CHATGPT_SITES_HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+chatgpt\.site$/;

export function chatGptIdentityAllowed(host: string | null | undefined, dev: boolean): boolean {
  if (dev) return true;
  const name = String(host ?? '')
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');
  return CHATGPT_SITES_HOST.test(name);
}
