// Browsers are sent on by a redirect in vercel.json and never see this page. Only an old one,
// which does not say that it is opening a page, gets here. A robot stays and reads the preview.
if (!/bot|crawl|spider|preview|externalhit|facebot|whatsapp/i.test(navigator.userAgent)) {
  location.replace("https://app.hub.sarnavskyi.com" + location.pathname + location.search);
}
