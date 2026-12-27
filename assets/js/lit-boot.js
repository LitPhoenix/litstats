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
    // Seasonal looks. Each one shows itself between its dates and is gone after them; Settings > Seasonal Look turns them
    // off. components.js reads window.LIT_SEASON. Add ?season=winter, easter, summer or halloween to a page to preview one.
    var now = new Date(), y = now.getFullYear(), at = function (yy, m, day) { return new Date(yy, m - 1, day).getTime(); };
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
    var eMonth = Math.floor(n / 31), eDay = (n % 31) + 1;                       // Easter Sunday this year
    var list = [                                                               // [name, first day, the day after the last]
      ['winter', at(y, 1, 1), at(y, 1, 7)], ['easter', at(y, eMonth, eDay - 14), at(y, eMonth, eDay + 2)],
      ['summer', at(y, 6, 21), at(y, 8, 22)], ['halloween', at(y, 10, 10), at(y, 11, 3)], ['winter', at(y, 12, 1), at(y + 1, 1, 7)]
    ];
    var ask = (/[?&]season=(winter|easter|summer|halloween)\b/.exec(location.search) || [])[1], s = null;
    for (var i = 0; i < list.length; i++) if (ask ? list[i][0] === ask : now >= list[i][1] && now < list[i][2]) s = { id: list[i][0], end: list[i][2], preview: !!ask };
    window.LIT_SEASON = s;
    if (s && (ask || ls.getItem('litstats_season') !== 'off')) d.setAttribute('data-season', s.id);
    d.setAttribute('data-icons', ls.getItem('litstats_icon_mode') || 'theme');
  } catch (e) { /* storage blocked: defaults apply */ }
})();
