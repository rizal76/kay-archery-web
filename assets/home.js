// The email button and the copy button both use the letter shown on the page, so there is one text to edit.
const to = 'kay.archery.app@gmail.com';
const subject = document.getElementById('subject').textContent;
const body = document.getElementById('template').textContent;

document.getElementById('mail').href =
  `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;

const copy = document.getElementById('copy'), copied = document.getElementById('copied');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${body}`);
      copied.textContent = 'Copied. Paste it into any email app.';
    } catch {
      copied.textContent = 'Your browser blocked copying. You can select the text of the letter instead.';
    }
  });
}
