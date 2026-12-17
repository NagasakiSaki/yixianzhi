renderStatusbar();

const steps = $$('.guide-step');
const back = $('#btnBack');
let step = 1;

function showGuideStep(number, focusHeading = false) {
  step = number;
  steps.forEach((section, index) => { section.hidden = index !== step - 1; });
  back.hidden = step === 1;
  $('#guidePosition').textContent = step + ' / ' + steps.length;
  if (!focusHeading) return;
  history.replaceState(history.state,'','onboarding.html?step=' + step);
  steps[step - 1].querySelector('h1').focus();
}

const initialStep = Number(new URLSearchParams(location.search).get('step'));
showGuideStep(steps[initialStep - 1] ? initialStep : 1);
back.onclick = () => showGuideStep(step - 1, true);
$$('[data-next]').forEach(button => {
  button.onclick = () => showGuideStep(Number(button.dataset.next), true);
});

const presets = presetItems().slice(0, 3);
$('#guidePieces').innerHTML = presets.map(item =>
  '<figure>' + itemImg(item) + '<figcaption>' + escapeHTML(item.name) + '</figcaption></figure>'
).join('');
const tryonButton = $('#guideTryon');
if (!presets.length) tryonButton.textContent = '打开试衣';
tryonButton.onclick = () => {
  const params = new URLSearchParams({guide:'1'});
  if (presets[0]) params.set('item',presets[0].id);
  AppNav.go('tryon.html?' + params);
};
$('#guidePhoto').onclick = () => AppNav.go('create-model.html?guide=1');
$('#btnFinish').onclick = () => AppNav.go('add-clothes.html?guide=1');

const preferences = $$('#pickPref .pick');
for (const button of preferences) {
  const selected = (Store.get().profile.pref || []).includes(button.dataset.v);
  button.classList.toggle('active', selected);
  button.setAttribute('aria-pressed', selected);
  button.onclick = () => {
    const active = button.classList.toggle('active');
    button.setAttribute('aria-pressed', active);
    const profile = Store.get().profile;
    Store.set({profile:{...profile,pref:preferences.filter(b=>b.classList.contains('active')).map(b=>b.dataset.v)}});
  };
}

function finishGuide() {
  Store.set({onboarded:true});
  AppNav.replace('home.html');
}

$('#finishGuide').onclick = finishGuide;
$('#skipGuide').onclick = finishGuide;
