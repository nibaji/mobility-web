// Sets the theme before the first paint. The content security policy forbids inline scripts.
(function () {
  var theme;
  try { theme = window.localStorage.getItem('mobility.theme'); } catch { /* Storage disabled. */ }
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  // Keep these two colours equal to --paper in src/theme.css.
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#182521' : '#f7f4ec';
})();
