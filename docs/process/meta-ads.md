# Meta (Facebook / Instagram) у грі — Android і iOS однаково, в усіх іграх студії

Власник 17.12.2026 (сесія Orbit Dash): «мета теж має якісно працювати і на андроід і на іос … вмикаємо AEM … повідом про це куб пікс і запиши
в репо студії як правило для реклами в мета». Еталони — CubePix, Патчі 125 / 125б / 125г (перша гра з Meta), і Orbit Dash, патчі 1280–1286
(`Orbit Dash/docs/patches/1280-meta-sdk.md` у приватному репо гри). Схема Remote Config — `remote-config.md`, згода — та сама, що TikTok
(`tiktok.md`).

## 1. SDK — лише App Events, нічого автоматичного

- **Meta SDK 19.x, лише App Events:** Android `com.facebook.android:facebook-core`; iOS — статичні FBSDKCoreKit_Basics, FBAEMKit, FBSDKCoreKit з
  `FacebookSDK-Static_XCFramework.zip` релізу facebook-ios-sdk (sha256 — наш замір у `ios/sdk/SHA256SUMS`), свій біндинг RoboVM
  (`FBSDKSettings` / `FBSDKAppEvents` / `FBSDKApplicationDelegate`), `<framework>Accelerate</framework>` (модель подій SDK на vDSP),
  пристроєвий зріз — `ios-arm64_arm64e`, маніфести приватності — `FB*_Privacy.bundle` у корінь `.app`.
- **Нічого не стартує саме:** Android — `FacebookInitProvider` прибрано з маніфесту (`tools:node="remove"`), `com.facebook.sdk.AutoInitEnabled`,
  `AutoLogAppEventsEnabled`, `AdvertiserIDCollectionEnabled`, `AutoLogMetaDataEnabled`, `AutoLogProductImprovementEnabled` = false; iOS — ті самі
  ключі Info.plist (`FacebookAutoLogAppEventsEnabled`, `FacebookAdvertiserIDCollectionEnabled`, `FBSDKAutoLogMetaDataEnabled`,
  `FBSDKAutoLogProductImprovementEnabled` = false), `FacebookAppID` у Info.plist немає. Звіт SKAdNetwork SDK — вимкнено
  (`setIsSKAdNetworkReportEnabled:false`): значення SKAN ставить гра для всіх гравців, як із TikTok.
- **Android — `FacebookSdk.fullyInitialize()` одразу після `sdkInitialize(app)`** (урок CubePix 125г: з AutoInit=false без нього SDK не «fully
  initialized» і ЖОДНА подія не йде). Потім `AppEventsLogger.activateApp(app)`.
- **Android — видимість Facebook / Instagram** (Meta Install Referrer, з Android 11): у маніфесті `<queries>` пакетів `com.facebook.katana` і
  `com.instagram.android` (не QUERY_ALL_PACKAGES). Рядок logcat «cannot call Facebook native apps unless the package visibility needs are declared»
  SDK 19 друкує ЗАВЖДИ для targetSdk ≥ 30 — не вада.

## 2. Ключі — блок `meta` у параметрі своєї платформи

```json
android  { "meta": { "app_id": "<Meta App ID>", "client_token": "<Client token>" } }
ios      { "meta": { "app_id": "<той самий App ID>", "client_token": "<той самий>" } }
```

- Один застосунок Meta на гру — один App ID на Android і iOS; блоки окремі, щоб вимикати платформу окремо. Старого `config` Meta не знає.
- Лише рядки; немає / порожньо / не той формат — SDK не стартує, тихо. Debug стартує лише за прапорцем лабораторії (Orbit Dash —
  `debug.od.meta 1` / `OD_PROPS="meta=1"`, CubePix — `--es meta 1` / `CP_META=1`): запуски власника не змішуються з гравцями кампаній.
- Запис — інструментом гри (`rc.py meta android|ios|all <App ID>`): токен — прихованим вводом / stdin (`pbpaste | …`), у виводі лише довжина;
  спершу `--dry`; запис у бойовий RC — зі слова власника. Client token Meta вважає вбудовуваним, але в чат і журнал його не пишемо.

## 3. Згода — та сама драбина, що TikTok, з одним винятком на iPhone (AEM)

- **ЄС / Велика Британія / Швейцарія:** мета TCF 1 **і партнер Meta 89 у Google Additional Consent** (`IABTCF_AddtlConsent`, до `~dv.`) — Meta не
  вендор TCF. Тому **Meta мусить бути серед рекламних партнерів повідомлення GDPR в AdMob** (у «Commonly used ad partners» вона є; перемкнули на
  ручний список — Meta лишається). Без згоди — SDK не стартує зовсім.
- **Штати США:** opt-out (GPP / US Privacy) — ні.
- **Решта світу:** так.
- **iPhone — AEM (Aggregated Event Measurement), власник 17.12.2026: «вмикаємо AEM».** ATT «Allow» більше НЕ вирішує, чи працює Meta, — лише
  чи йде рекламний ID: «Allow» — події з IDFA; відмова — ті самі події **без IDFA** з позначкою «без відстеження»
  (`setIsAdvertiserIDCollectionEnabled:` / `setIsAdvertiserTrackingEnabled:` = стан ATT, і заново на кожну зміну ATT у Параметрах iOS), Meta
  агрегує їх і вчить кампанії iOS. До відповіді ATT цього запуску — чекаємо (установка йде вже з правильним статусом). Згода ЄС / US opt-out —
  як вище. **TikTok на iPhone — як і був: без ATT «Allow» не стартує.**
  - Чому: у іграх «Allow» тиснуть ≈ 25–35 % — без AEM Meta бачить решту лише через SKAdNetwork (пізно, грубо, без доходу з реклами).
  - Ризик, який власник прийняв: Apple вважає «відстеженням» передачу даних рекламній мережі для вимірювання, якщо мережа може пов'язати їх
    з людиною; Meta заявляє AEM сумісним. Тому чесно в політиці приватності: без ATT — події без IDFA для агрегованих звітів (Orbit Dash,
    `site/src/privacy.html`, рядок Meta в таблиці iPhone і «Your choices»), App Privacy в App Store — Meta в даних «використання застосунку»
    й «ідентифікатори» (IDFA — лише з ATT).

### 3а. AEM — перевірено на Orbit Dash 17.12.2026 (інші ігри цього НЕ перетестовують)

Власник 17.12: «повідом куб пікс що все працює і як має працювати що б вона не тестувала це бо ти вже потестив». Поведінку SDK 19.0.1 з AEM
перевірено один раз — на Orbit Dash (патч 1286, `Orbit Dash/docs/patches/1280-meta-sdk.md`); інша гра, що бере той самий SDK і той самий
код за цим правилом, **не повторює** прогонів нижче на телефонах — лише збирає свій код і ганяє свої тести (розділ 6, перші два пункти).
Перетестовувати — лише якщо інша версія SDK чи інша логіка.

| що | як має бути (перевірено) |
|---|---|
| ATT «Просити програму не стежити» (DENIED) | SDK стартує; журнал гри `SDK 19.0.1 стартував — … IDFA=ні — AEM`; у запиті до Meta `advertiser_tracking_enabled = 0`, `advertiser_id_collection_enabled = 0`; усі 6 сигналів і `AdImpression` з `_valueToSum` → **Flush Result : Success** |
| ATT «Дозволити» (AUTHORIZED) | SDK стартує з IDFA; ті самі події → Success (XR, 1285) |
| ATT ще не відповідали цього запуску | SDK чекає («згода ще невідома (UMP / крок ATT)») — установка йде вже з правильним статусом |
| ЄС без згоди на Meta (партнер 89) | SDK не стартує зовсім; після «Consent» у формі — `IABTCF_AddtlConsent` містить 89 → старт одразу (Redmi, 1285) |
| згорнути й повернути гру | `fb_mobile_deactivate_app` (з тривалістю сесії) і `fb_mobile_activate_app` → Success |
| Android release (R8) | класи Meta живі (mapping), автозапуску немає, `<queries>` Facebook / Instagram; Redmi — 6 сигналів → «Flush completed» |
| Events Manager | набір даних «Active»: App installs, Activate app, Complete tutorial, Achieve level, Unlock achievement, Spend credits, AdImpression |

Нюанс, не вада: у першому запуску після установки SDK може не записати в журнал перший `activate_app` одразу по старту — сесію він веде
(наступний `deactivate_app` несе її тривалість), установку рахує окремо (`MOBILE_APP_INSTALL`).

## 4. Події — ті самі моменти, що TikTok, + дохід з реклами

Одна мапа в спільному коді (`MetaSignals`, як `TikTokSignals`), доставка — платформа (Android `AppEventsLogger`, iOS `FBSDKAppEvents`).
Стандартні імена (константи SDK, однакові на обох платформах):

| подія | коли |
|---|---|
| `activateApp` (установка й запуски) | старт SDK і кожне повернення в гру |
| `fb_mobile_tutorial_completion` | туторіал пройдено |
| `fb_mobile_level_achieved` | гравець виріс: новий рекорд / перший прохід рівня / нова картина |
| `fb_mobile_achievement_unlocked` | досягнення: корона, місія, нагорода |
| `fb_mobile_spent_credits` | витратив внутрішню валюту |
| `AdImpression` + `valueToSum` + `fb_currency` + `ad_type` | кожен показ реклами з ціною (AdMob paid event > 0) — для оптимізації за цінністю |

Покупки не шлемо (автоматичний облік вимкнено; сигнал закупівлі — дохід з реклами).

## 5. Консоль Meta (робить власник, сесія веде по скрінах)

- developers.facebook.com: застосунок гри в портфоліо Lewydo, use case «Create & manage app ads with Meta Ads Manager» (Tech Provider —
  НЕ брати, незворотно); Basic — політика приватності гри, Data deletion URL — `…/privacy.html#delete`, Games → підкатегорія; платформи
  Android (пакет, `…MainActivity`, key hashes — порожньо) та iOS (Bundle ID, iPhone / iPad Store ID); автологування подій і покупок — Off;
  Advanced → Authorized ad account IDs — кабінет гри; Publish (App Review не потрібен).
- Events Manager → набір даних гри → Settings: Automatic event logging — **Off**, Event Suggestions — **Off**, Advanced matching — Off,
  SKAdNetwork «Configure events» — не чіпати.
- Окремий рекламний кабінет на гру («Lewydo · <Гра>»); системний користувач звітів `lewydo-reports` — **View performance** на кожен кабінет
  (ранковий звіт «📘 Meta реклама» і окупність — `metaads.py` / `paybq.py` у репо Orbit Dash).

## 6. Перевірка перед злиттям

- Тести: ключі з RC, згода (партнер 89, US opt-out, iPhone AEM), імена подій = константи SDK.
- Android: `assembleDebug` + **release з R8** (`minifyReleaseWithR8`: класи Meta в mapping), злитий маніфест — без `FacebookInitProvider`, з
  `<queries>`.
- iOS: `:ios:test`, лінк `.app` з Meta SDK (після повного диска Мака — `--no-daemon`, не `gradlew --stop`), probe біндингу (`meta probe`).
- Телефони (debug з прапорцем Meta): установка / activate_app і **всі сигнали + AdImpression з сумою** доходять (лабораторія `metasig` —
  лише в провайдер Meta, повз GA4): Android logcat «Flush completed», iOS FBSDKLog «Flush Result : Success»; згода ЄС — `consent geo eea` +
  reset → Consent → `meta89=true`; iPhone без ATT (симулятор) — SDK стартує «IDFA=ні — AEM», події йдуть.
- Events Manager: набір даних — App installs «Active».

## 7. Готовий промпт для сесії гри

> Підключи Meta (Facebook / Instagram) SDK за правилом студії `docs/process/meta-ads.md` (репо roshevasternin.github.io) — Android і iOS, ключі
> `android.meta` / `ios.meta`, згода як TikTok (ЄС — партнер Meta 89), на iPhone — AEM (ATT лише для IDFA), події з `MetaSignals` + AdImpression,
> нічого автоматичного; еталон коду — Orbit Dash 1280–1286 і CubePix 125. Перевір усе з розділу 6 і напиши запис патча.
