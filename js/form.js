/* Anfrage-Formular -> WhatsApp (wie in der 2D-Version) */
(function () {
  var form = document.getElementById('wa-form');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form), l = d.getAll('leistung'), name = String(d.get('name') || '').trim();
    var err = document.getElementById('form-error');
    if (!l.length || !name) { err.hidden = false; return; }
    err.hidden = true;
    var z = ['Hallo, ich interessiere mich für: ' + l.join(', ') + '.'];
    if (d.get('ort')) z.push('Ort: ' + d.get('ort'));
    if (d.get('termin')) z.push('Wunschtermin: ' + d.get('termin'));
    if (d.get('text')) z.push('Beschreibung: ' + d.get('text'));
    z.push('Name: ' + name);
    window.open('https://wa.me/491603313379?text=' + encodeURIComponent(z.join('\n')), '_blank', 'noopener');
  });
})();
