# Промпт: дозволи приватності (GDPR, US state regulations, ATT) — на лоадері гри, без Remote Config

**Закон студії для всіх ігор з рекламою** (власник 15.12.2026: «не треба ремоут, це буде закон: панелі про згоду ставимо на лоадері…
саме на лоадері, а не на екрані бренду»; уточнення того ж дня: «в момент радості ми запитуємо різні дозволи на сповіщення і тп.,
але ось ці дозволи на GDPR, ATT, US state regulations — це на лоадері»). Замінює правило 22.11.2026 «у момент радості» (B + запасний C) — чому відмовились, нижче.
Вставити в `CLAUDE.md` будь-якої гри студії з рекламою або дати сесії першим повідомленням.

Пов'язане: смуга згоди на аналітику на сайті — `analytics-consent.md`; кнопка реклами за нагороду — `rewarded-ads.md`; панелі, що
вискакують самі, — `popups.md`; TikTok і SKAN — `docs/process/tiktok.md`.

```markdown
## Дозволи приватності — на лоадері гри, без Remote Config (закон студії, власник 15.12.2026)

**Що саме на лоадері — три дозволи приватності для реклами:**
- **GDPR** — згода Google UMP (ЄЕЗ, Британія, Швейцарія);
- **US state regulations** — повідомлення Google UMP для штатів США із законами про приватність (GPP / «Do not sell or share»);
- **ATT** — системне вікно Apple на iPhone (з поясненням IDFA перед ним).

**Що НЕ на лоадері — лишається в моменті радості:** дозвіл на сповіщення (`docs/process/notifications.md`), прохання відгуку,
пропозиції покупок та інші наші прохання — після того, як гравець відчув гру (забрав нагороду, пройшов рівень / зібрав картину), по одному
за раз. Цей закон момент радості для них не скасовує.

**Де:** перший запуск, **на лоадері гри** (CubePix — лоадер Pix, Orbit Dash — свій лоадер) — **після** екрана бренду Lewydo.
**Не на екрані бренду:** заставку Lewydo (серце, звук «Бум-бум») не перекриваємо й не зупиняємо — вона доходить до кінця, і лише тоді
лоадер гри показує панелі згоди. **Лоадер чекає відповіді**, гра далі — після неї.

**Лише стандартні вікна — жодних наших панелей-пояснень** (власник 15.12.2026: «наших панельок, що пояснюють UMP, ATT, не треба —
вистачить і стандартних»; кожна наша картка — ще одне прохання до гравця на лоадері):
- **форма Google UMP** (GDPR чи US state regulations — як вирішить Google) → на iPhone **пояснення IDFA Google** → **системне вікно
  Apple ATT**; більше нічого;
- нашої картки перед формою (priming: «Вхід вільний» CubePix, KEEPING IT FREE Orbit Dash) — **немає**;
- нашого пояснення перед ATT — **немає**; **пояснення IDFA від Google в AdMob** (Privacy & messaging → IDFA explainer) — **лишаємо
  опублікованим** (власник 15.12.2026: «лишаємо, якщо це впливає на дохід» — воно підвищує частку «Дозволити»): це стандартне вікно
  Google, UMP малює його в тій самій формі й сам кличе вікно Apple; гра кличе ATT сама лише тоді, коли UMP його не показав.

**Потік:** щозапуску `requestConsentInfoUpdate`, потім `loadAndShowConsentFormIfRequired` — Google сам вирішує за країною,
що треба показати (GDPR чи US state regulations), і показує це тут, на лоадері → на iPhone вікно ATT (кожному новому гравцеві
iPhone, незалежно від країни). Хто вже відповідав — нічого не
питаємо (зміна — лише через PRIVACY OPTIONS / Параметри iOS). Далі UMP сам приносить форму, коли згода спливе (~13 місяців).

**Без Remote Config.** Момент згоди зашитий у коді, вимикача немає: конфіг не доходить до першого запуску свіжої установки, а саме тоді
згода й потрібна. Старий ключ `shared.consent` гра не читає (у Remote Config — retire за `remote-config.md`). Інший момент (перша
перемога, тап реклами) — лише DEBUG-перемикач для перевірки, не гравцям.

**US state regulations:** повідомлення створене в AdMob (Privacy & messaging → US state regulations); що Google покаже на старті —
показуємо на лоадері в тому самому потоці; відмову «Do not sell or share my data» гравець будь-коли відкриває рядком PRIVACY OPTIONS у
налаштуваннях (видно, лише де UMP каже `privacyOptionsRequirementStatus` = REQUIRED). Перевірка — debug-географія UMP `REGULATED_US_STATE`.

**Реклама до відповіді:** де діє GDPR (ЄЕЗ, Британія, Швейцарія) — жодного запиту реклами (UMP `canRequestAds` = false, банер теж);
поза GDPR — реклама як завжди (у штатах США — з відповіддю UMP / GPP, яку SDK передає сам); iPhone — після вікна ATT. `requestConsentInfoUpdate` — щозапуску (Google).

**Чесно (Google, Apple 5.1.1(iv) і 5.1.2(i)):**
- кнопки форми рівноцінні, нічого не ввімкнено заздалегідь, «Не погоджуватися» не ховаємо;
- за згоду чи ATT нічого не даємо й нічого не забираємо (жодних монет, бонусів, «без реклами за дозвіл»);
- на лоадері — лише ці дозволи приватності; жодних інших прохань (сповіщення, відгук, покупка) — вони в моменті радості, одне за раз (Ходент).

**Аналітика (однаково в усіх іграх):**
- GA4: `consent_prompt {step: shown|accept|decline|manage, where: start}`, `consent_result {outcome: personalized|non_personalized|limited}`,
  `att_prompt {step: shown|allow|deny, where: start}`, `att_result {outcome: authorized|denied|restricted|not_determined}`;
  user properties `consent` (personalized | non_personalized | limited | not_required) і `att` — дохід за сегментами.
- GA4 не бачить тих, хто відмовив, тому **чесний % згоди — з анонімного лічильника** без id / IP / UA:
  `POST https://stats.lewydo.com/g`, text/plain JSON ≤ 256 байт, усі поля рядками — `g` (od | cp | …), `os` (a | i), `k` (consent | att),
  `e` (shown | accept | decline | manage · shown | allow | deny), `w` (start), `o` (personalized | non_personalized | limited |
  authorized | denied | restricted | none), `gdpr` (0 | 1 | x); один запит на крок, у фоні, без повторів, лише release-збірки → картка
  «🛡 Згода» в ранковому звіті.
- **Android: захистити метод згоди від R8**, інакше відмова мовчки не доходить до Firebase. Правила keep для `FirebaseAnalytics.setConsent`,
  `$ConsentType` і `$ConsentStatus` — у `proguard-rules.pro` кожної гри з UMP і Firebase; текст правил і перевірка — нижче,
  «Відповідь гравця має дійти до Google Analytics».
```

## Відповідь гравця має дійти до Google Analytics (24.12.2026)

**Як це влаштовано.** Після форми UMP сам записує чотири стани Firebase: `analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`. Умови Google:
в AdMob → Privacy & messaging → European regulations → Settings увімкнено consent mode для реклами й для аналітики, а Firebase стартував раніше за UMP
(https://developers.google.com/admob/android/privacy/consent-mode, те саме для iOS).

**Чому на Android відповідь може мовчки не дійти.** UMP шукає `FirebaseAnalytics.setConsent`, `$ConsentType` і `$ConsentStatus` **за назвою**, а R8 у release перейменовує ці класи й
викидає метод, якщо гра його сама не кличе. Гра помилки не бачить: UMP лише пише рядок у logcat. У debug усе гаразд — там R8 немає, тому дивитись треба release. Без цих станів не доходить ні
відмова (`analytics_storage` лишається granted), ні згода (`ad_user_data` і `ad_personalization` у Європі лишаються denied, і Google Ads втрачає дані). На iPhone такого стискання немає.

**Правила в `proguard-rules.pro`** (гра з UMP і Firebase Analytics):

```proguard
# UMP передає згоду гравця у Firebase, шукаючи метод за назвою: без цих правил відмова й згода не доходять
-keep class com.google.firebase.analytics.FirebaseAnalytics {
    public static com.google.firebase.analytics.FirebaseAnalytics getInstance(android.content.Context);
    public void setConsent(java.util.Map);
}
-keep class com.google.firebase.analytics.FirebaseAnalytics$ConsentType { *; }
-keep class com.google.firebase.analytics.FirebaseAnalytics$ConsentStatus { *; }
```

**Сторож — з першого дня,** бо вада мовчить: оновлення бібліотеки Google може змінити назви, і відповідь знову перестане доходити.
- тест: три правила на місці, а Firebase досі має саме такі класи й `setConsent(Map)`;
- звірка готової збірки перед кожною публікацією: у `mapping.txt` (він є і всередині AAB) обидва класи, `getInstance` і `setConsent` зі своїми назвами, інакше release не йде.
  Зразки: Orbit Dash — `docs/lab/release/consent-mapping.py`, CubePix — «Consent guard» у `android/build.gradle.kts` (після `minifyReleaseWithR8`, сам спиняє збірку).

**Записувач — один.** Наш шлях — UMP; свого `setConsent` поруч не писати. Гра, яка пише сама, пише всі чотири стани за відповіддю гравця, і після повної відмови
`analytics_storage` теж denied: `canRequestAds` тут не годиться, після відмови він лишається true.

**Перевірка:**
1. `mapping.txt` release: обидва класи й `setConsent` мають назви самі в себе (`… -> …` однакові з обох боків).
2. Форму перевіряти лише зі **справжнім App ID** (блоки реклами — тестові). З тестовим App ID Google UMP завжди пише `UMP_consentModeValues` = `4444` — режим не налаштовано, і з такого
   прогону не можна робити висновків. Зі справжнім App ID поза Європою там `3333`.
3. Android, logcat `UserMessagingPlatform`: є «Update Firebase» (рівень debug), немає «No Firebase class found» і «Failed to invoke» (warning). iPhone — рядки `I-ACS023221`.
4. Після відмови подій гри немає. Безіменні автоматичні сигнали Google (`first_open`, `screen_view`, реклама; ідентифікатор порожній) лишаються — так працює його режим згоди, це не вада.
5. Відмова, дана ще у збірці без правил, застосовується сама: поставити нову збірку поверх — стани denied з першого запуску, форма вдруге не питає.
6. Після виходу оновлення — звірити анонімний лічильник (`decline`) з `consent_result` = `limited` у GA4 за ті самі дні: у GA4 таких 0 або одиниці, на Android так само, як на iPhone.

**Числа після цього.** Гра, яка додала правила пізніше, побачить у Європі на Android трохи менше «нових» і «активних» у GA4: там не буде тих, хто відмовив, зокрема й раніше, як і має бути. До нуля вони не впадуть: `first_open` іде через кілька секунд після старту,
тож хто відповів пізніше, уже порахувався новим, а далі його не видно. Це не втрата гравців —
порівнювати версію з версією і з лічильником магазину.

## Чому на лоадері, а не в момент радості (15.12.2026)

З 22.11 обидві гри питали згоду «в момент радості» (B — перша пройдена «одиниця гри», C — тап реклами за нагороду, вимикач — Remote Config).
Цифри CubePix 01–13.12 показали, що це гірше:
- **вікно бачила меншість:** GDPR — лише ≈ 40 % нових гравців Європи (17 з 43), ATT — ≈ 31 % нових на iPhone (17 з 55). Решта йшла раніше,
  і TikTok / Meta бачили лише третину установок — реклама гри вчилась на третині даних;
- **Remote Config не допомагає:** до першого запуску свіжої установки конфігу ще немає, тож вимикач не керує саме тим запуском, де згода
  потрібна (14.12 спроба `start` через RC вимкнула й B — відкотили);
- **Apple:** Orbit Dash 4.0.0 двічі відхилили за 2.1 — рецензент на iPad не дійшов до ATT, бо треба було пройти рівень.
Тому — як у більшості ігор: на старті, у кожного нового гравця, на лоадері гри. Екран бренду лишається недоторканим — це наш підпис.

## Як це в іграх студії

- **CubePix** — з 4.0.1 (20, 14.12.2026): над лоадером Pix після заставки Lewydo, без Remote Config (Патч 172, прототип `CONSENT_TIMING.def = 'start'`).
- **Orbit Dash** — перейти так само: потік на своєму лоадері після заставки Lewydo, без `shared.consent`; патч у грі й прототипі своєю сесією.
