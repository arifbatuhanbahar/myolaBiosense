// Eski .html adresiyle gelinirse adres çubuğunda dosya adı kalmasın: /ortez.html → /ortez, /index.html → /
if (/^(myolabiosense\.com|localhost)$/.test(location.hostname) && /(\/index|\.html)$/.test(location.pathname)) {
  history.replaceState(history.state, "", location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") + location.search + location.hash);
}
