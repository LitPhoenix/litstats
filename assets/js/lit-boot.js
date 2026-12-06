/* lit-boot.js: load synchronously in <head>, before any stylesheet paints.
   Applies the saved theme / colour assist / contrast / font / icon style to <html>
   so the page never flashes the default theme. components.js owns changing them. */
(function () {
  try {
    var d = document.documentElement, ls = window.localStorage;
    var theme = ls.getItem('litstats_theme') || 'dark';
    d.setAttribute('data-theme', theme);
    if (theme === 'light' || theme === 'cherry') d.classList.add('light-theme');
    var a11y = ls.getItem('site-a11y');
    if (a11y && a11y !== 'default') d.setAttribute('data-a11y', a11y);
    if (ls.getItem('site-a11y-contrast') === 'high') d.setAttribute('data-a11y-contrast', 'high');
    var font = ls.getItem('litstats_font_mode');
    if (font && font !== 'default') d.setAttribute('data-font', 'minecraft');
    // Faithful Pixel: members only (litstats_member_until), otherwise it shows as Minecraft Pixel
    if (font === 'faithful' && Number(ls.getItem('litstats_member_until') || 0) > Date.now()) d.setAttribute('data-font-face', 'faithful');
    d.setAttribute('data-icons', ls.getItem('litstats_icon_mode') || 'theme');
  } catch (e) { /* storage blocked: defaults apply */ }
})();
