# Промпт: акаунт і хмарне збереження: прогрес іде за гравцем на новий телефон, нічого не губиться

Рішення власника 03.12.2026 (Orbit Dash і CubePix: «обмінюйся інформацією з CubePix … щоб процес з акаунтами був схожий, і потім запишемо
це як стандарт в репо студії, коли все затверджу»; того ж дня — «щоб з будь-яким оновленням синхронізація теж оновлювалась»,
«мережа зникла, потім з'явилась — то все синхронізується саме»; затверджено 03.12.2026). Вставити в `CLAUDE.md` будь-якої гри студії
з сейвом прогресу або дати сесії першим повідомленням.

**Головне — суть, не вигляд.** Правило каже, ЩО гравець бачить і ЯКІ гарантії дає хмара: прогрес не губиться, нагороди не дублюються,
гравець нічого не перевіряє руками. Як це намальовано (шрифт, капс, барви, форма плит) — справа кожної гри, у її власній мові. Числа — орієнтир.

```markdown
## Акаунт і хмарне збереження (стандарт студії 03.12.2026, docs/ux/cloud-save.md у репо студії)

Без нашого сервера: Android — Google Play Games **Saved Games** (Snapshots); iPhone — iCloud Key-Value Store (сейв до ~1 МБ) або
Game Center saved games (більший сейв); веб — лише браузер. Копію бачить лише гравець у своєму акаунті, ми — ні.

### Що бачить гравець
- **Картка профілю — перша плита SETTINGS** (над мовою), лише з меню, не з паузи й не з рівня: фото акаунта (немає — перша літера імені
  на барві гри; не ввійшов — силует) · ім'я · другий рядок «{games}». Фото — лише показ на телефоні, кеш, нікуди не надсилається.
- **Картка клікабельна і веде в профіль платформи** (власник 04.12.2026: «коли клікну на цю панельку акаунта — відкриється гуглплей
  акаунт або гейм центр, де я зможу змінити іконку чи назву … і щоб ясно було, що воно клікабельне»):
  - видно, що це кнопка: праворуч пігулка **EDIT** (не голий ›), натиск підсвічує всю картку; тап по будь-якому місцю картки = EDIT;
  - **Android** — профіль Google Play Games у Play Маркеті (там аватар з олівцем і gamer name): `ACTION_VIEW https://play.google.com/games/profile`
    + `setPackage("com.android.vending")`, `FLAG_ACTIVITY_NEW_TASK`. Застосунку «Play Ігри» на нових телефонах немає (профіль з осені 2025 —
    у Play Маркеті, довідка Google answer/2954594), тож він — лише запасний шлях. Запасні по черзі: «Огляд профілю» Сервісів Google Play,
    застосунок Play Ігор, його сторінка в Play, браузер (OD: `MainActivity.openPlayGamesProfile`, патч 329). Глухого кута немає: нічого не
    відкрилось — звук відмови;
  - **iPhone** — Game Center `.localPlayerProfile`: `GKGameCenterViewController(state: .localPlayerProfile)` (iOS 14+) чи
    `GKAccessPoint.shared.trigger(state: .localPlayerProfile)`; старіше — лист профілю гри;
  - повернення — без App Open (вікно `ReturnGuard`), ім'я й фото — наново (кеш фото геть, «хто» одразу); якщо гра має рейтинг з ім'ям
    платформи — той самий шлях оновлює й його;
  - не ввійшов: Android — тап по картці = SIGN IN (вікно входу), iPhone без Game Center — › і лист профілю (увійти можна лише в Параметрах).
- **Стан збереження — окремим рядком CLOUD SAVE під карткою** (та сама плита, роздільник): ☁ · CLOUD SAVE · стан барвою тону ›, тап —
  лист PROFILE. Так у картки одна дія (профіль платформи), у рядка — своя (наша хмара).
- Не ввійшов (Android) — NOT SIGNED IN · «Only on this phone» · SIGN IN (`GamesSignInClient.signIn()`). iPhone без Game Center — NOT
  SIGNED IN; якщо хмара — iCloud, прогрес усе одно там, і лист це пояснює (увійти можна лише в Параметрах). Веб — «Guest» · «This browser only».
- **Лист PROFILE:** шапка (фото, ім'я, платформа, «Progress: …») → колодязь стану (☁ + заголовок + рядок) → 3 числа прогресу гри →
  1 абзац пояснення → **SYNC NOW** → **SWITCH ACCOUNT** → CLOSE. Стан хмари змінився — лист оновлюється на місці.
- **SWITCH ACCOUNT** — 4 короткі кроки + головна **OPEN SETTINGS** + тихе **LATER**. Гра не може сама вийти чи змінити акаунт
  (Play Games v2 без signOut, Game Center — лише Параметри). OPEN SETTINGS: Android `Settings.ACTION_SETTINGS`, iPhone
  `UIApplication.openSettingsURLString` (інші адреси Параметрів — приватні, App Review відхиляє). Повернення з Параметрів — без App Open.
- **Новий телефон / перевстановлення:** завантажувач чекає хмару ≤ 2,5–3 с → картка **WELCOME BACK!** (3 числа, LET'S GO), туторіал не показується.
- Прогрес прийшов з іншого пристрою — тост **PROGRESS FROM YOUR OTHER DEVICE**.
- **WHICH PROGRESS?** — лише коли інший акаунт має свій справжній прогрес АБО в хмарі інша справжня гра, і жодна не покриває іншу:
  дві картки-кнопки (THIS PHONE / CLOUD чи ім'я акаунта) з 3 числами й «played N ago», тап — лишити її; тихе **MERGE BOTH**; тап повз
  і «Назад» не закривають. Відкинуте — у сховок на телефоні (повертається зі старим акаунтом), лінія — у `drop`, другий пристрій не питає вдруге.
- **Стани (рядок CLOUD SAVE):** Saved just now · Saved N min ago · Saving… · Offline · Only on this phone · iCloud off · Update the game · Will retry.
  **Заголовки листа:** Your progress is safe · Saving… · Saved on this phone · Not signed in · iCloud is off · Newer save in the cloud ·
  Couldn't save · Choose a save. «Saved N min ago» оновлюється саме.
- Знак хмари: ✓ — барва акценту гри, ⚠ — золото, ✕ — сірий. Вимикача CLOUD SAVE немає (хто не хоче — не входить / вимикає iCloud).
- Тексти — англійською, ключі перекладу; назви магазину й сервісу — лише `{store}` / `{games}` (App Review 2.3.10); без знаків, яких
  немає в шрифтах гри. Інші мови — на слово власника.

### Як працює (гарантії)
- Перед кожним записом — **злиття** з хмарним (хмара — «останній записав»), тож перезапис нічого не губить.
- Валюти й лічильники — **журнал по пристроях** (свій рядок кожного пристрою, злиття — max по рядку, значення = старт + Σ(додав − зняв));
  мінус від подвійної офлайн-витрати — прощення рядком корекції.
- Разові нагороди й покупки — **ключі** (`claims[key]`): одна нагорода на двох телефонах не дублюється; старі ключі з датою згортаються по місяцях.
- «Лише вгору»: max / OR / об'єднання; вибір гравця — новіший; щоденне — новіший день.
- **Кожне поле сейва має правило злиття, і це стереже тест:** карта поле → правило (COUNTER · MAX · MIN · OR · UNION · LWW · DAY · BETTER ·
  NESTED · DEVICE…) у грі й у прототипі; тест порівнює схему сейва з картою — нове поле без правила червоне. Нове поле сейва → рядок карти +
  правило злиття (гра й прототип), лічильник → облік, нагорода / покупка → ключ.
- Id пристрою — поза сейвом і поза резервною копією (Android noBackup / exclude, iPhone + identifierForVendor).
- Новіша версія гри писала хмару → старша зливає собі, **не пише** (стан «Update the game»); невідомі поля не губляться.
- Запис — після зміни не частіше **60 с**, вихід у фон — одразу, SYNC NOW — одразу. Читання — старт, повернення в гру, подія хмари, SYNC NOW.
- **Мережа — сама, гравець нічого не перевіряє:**
  - офлайн / помилка (на «хто ввійшов», читанні чи записі) → повтор щохвилини, доки не вийде, — один ланцюжок, не плодиться;
  - мережа повернулась (Android — `ConnectivityManager` колбек, веб — подія `online`) → синхронізація завжди, в обидва боки; iPhone —
    iCloud сам доносить офлайн-записи, чуже приходить подією `didChangeExternally`;
  - заробив, поки летів запис, — після запису ще один запис (≤ 60 с);
  - повернення в гру — читання одразу, якщо щось чекає (незаписане, офлайн / помилка, «не ввійшов», iCloud вимкнено, гравець ходив у
    Параметри з OPEN SETTINGS), інакше не частіше ніж раз на кілька хвилин;
  - вхід / вихід з iCloud чи Play Games деінде — гра бачить на поверненні (iPhone — ще й `NSUbiquityIdentityDidChange`).
- Тести обов'язкові: злиття (вектори прототип = гра, тисячі «світів» 2–3 телефонів: валюта, нагороди, рекорди — правда), сторож полів,
  мережа (офлайн 5 хв → ≤ 1 таймер; мережа назад → хмара = телефон).
- Аналітика: `cloud_sync {outcome, where}`, `cloud_choice {pick, reason}`.

### Консолі й політика (робить ВЛАСНИК сам; сесія — інструкція й нагадування)
- Play Console → Play Games Services → Configuration → **Saved Games ON** (до 24 год). Data safety: прогрес гри — App activity
  (App functionality).
- Apple: App ID → **iCloud** (KVS; для Game Center saved games — ще iCloud Documents + контейнер), перегенерувати профілі; App Privacy —
  Gameplay Content (App Functionality, не прив'язано, без стеження).
- Політика: «копія прогресу у вашому акаунті Google Play Games / iCloud, ми її не бачимо»; видалення — і хмарна копія; як обійтись без хмари.
  Сайт — разом з виходом оновлення в магазині (`docs/process/web-release.md`).
- Спершу прототип (усі листи й стани, тести злиття), потім гра 1:1; перевірка між двома телефонами — лише після кроків власника в консолях.
```

## Де ігри можуть відрізнятись (рішення кожної гри)

| | Orbit Dash | CubePix |
|---|---|---|
| сховище iPhone | iCloud Key-Value Store (сейв ≈ 3–52 КБ) | Game Center saved games (сейв до ~450 КБ з полотнами; власник хоче гравця в Game Center) |
| «справжній прогрес» (для WHICH PROGRESS?) | ≥ 1 пройдений рівень або ≥ 10 ранів | ≥ 2 картини |
| SIGN IN, коли не ввійшов | пігулка SIGN IN прямо в картці + велика в листі | лише в листі профілю (SETTINGS 360 × 800 без прокрутки) |
| EDIT картки (608) | пігулка EDIT; тап — профіль платформи + оновлення імені RANKS | — (CubePix доповнить) |
| SWITCH ACCOUNT — куди веде | 4 кроки + OPEN SETTINGS (`Settings.ACTION_SETTINGS`); перейти на пряму дорогу — окремим патчем | власник 04.12: пряма дорога туди, де ОС дає змінити: Android — `GamesClient.getSettingsIntent()` → `Intent("com.google.android.gms.games.ui.settings.LAUNCH_GAMES_SETTINGS_V2").setPackage("com.google.android.gms")` (Redmi 10C: «Огляд профілю» → «Обліковий запис для входу» → «Змінити обліковий запис для певної гри») → `Settings.ACTION_SETTINGS`, підказка одним рядком; iPhone — `openSettingsURLString` + рядок «Game Center → вийди й увійди іншим» (профіль Game Center акаунт не змінює, Параметри › Game Center напряму App Review не дозволяє) |
| iPhone без Game Center | хмара є (iCloud), картка NOT SIGNED IN, лист пояснює | хмари немає — «Only on this phone», SIGN IN → кроки Параметрів |
| 3 числа в профілі | ◆ · LEVELS · BEST | ★ · картини · монети |
| старт гаманця | зерно під pid (копії — max, різні pid — сума) | рядок `$start` на лінію |
| читання на поверненні без «чекає» | раз на 5 хв | через ≥ 1 хв |

Назви правил злиття: OD `LWW` = CubePix `CHOICE`, OD `NESTED` = CubePix `DEEP` (решта однакові). Кнопка профілю — **SYNC NOW** в обох
(CubePix мала SAVE NOW — вирівнює).

**Кроки SWITCH ACCOUNT (англ., ключі перекладу):**
- Android: Tap OPEN SETTINGS below, then open Google, then All services → Tap Settings for Google apps, then {games}, then Sign in account →
  Under “Change the account by game”, find {game} and tap Change → Come back to {game}. (Шлях — довідка Google answer/14754238.)
- iPhone: Tap OPEN SETTINGS below, then go back to the main Settings screen → Tap {games} — sign out and sign in with the other account →
  Your progress follows your Apple Account in iCloud (Settings, then your name) → Come back to {game}.

## Як це зроблено в іграх (для довідки, не для копіювання вигляду)

### Orbit Dash (патчі 600–607 у main `7c31ebab7`; 608 — картка → профіль платформи, гілка `claude/cloud-profile-608`)
- Прототип: `prototype/cloud-crdt.mjs` (злиття), `cloud-save.mjs` (рішення, синхронізація, `pullDue` / `STUCK`), `cloud-save.jsx`
  (картка, листи, тост, знак), `cloud-save.test.mjs` (5000 світів, `PROTO_FIELDS` — сторож полів).
- Гра: `core/…/game/cloud/` — `CloudMeta`, `CloudCrdt`, `CloudSave`, `CloudSync`, `CloudClaims`, **`CloudFields.kt`** (карта полів);
  Android `PgsCloud`, iOS `ICloudKvs`; вид — `game/actors/panel/cloud/` (`AProfileCard`, листи). Тести `CloudCrdtTest`, `CloudSaveWorldTest`,
  `CloudFieldsGuardTest`, `CloudSyncNetTest`. Задум — `docs/research/cloud-save/DESIGN.md`.

### CubePix (гілка `claude/objective-nobel-b02d95`)
- Прототип: хмарне збереження Play Games Saved Games / Game Center, картка акаунта першою в Налаштуваннях, «З поверненням!», тост,
  DEBUG «ХМАРА», знімки `tests/cloud-shots.spec.js`; кіт — `cubepix-prototype/docs/cloud-save-kit/`.
